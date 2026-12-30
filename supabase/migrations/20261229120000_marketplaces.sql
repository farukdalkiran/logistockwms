-- Pazaryeri mağazaları ve siparişleri.
-- API anahtarları yalnızca Supabase Vault'ta şifreli durur. Bir kez yazılır; hiçbir
-- panel kullanıcısı okuyamaz veya değiştiremez. İki tablo da tarayıcıya kapalıdır,
-- yalnızca sunucu (service_role) kullanır. Mevcut hiçbir tabloyu değiştirmez.
--
-- Anahtar yenileme bilerek panelde yoktur. Yalnızca Supabase SQL Editor'de:
--   DELETE FROM public.marketplace_stores WHERE id = '<mağaza id>';
-- çalıştırılıp mağaza yeniden eklenir (siparişleri bir sonraki eşitlemede yeniden gelir).
-- Bir mağazayı hemen durdurmak için:
--   UPDATE public.marketplace_stores SET is_active = false WHERE id = '<mağaza id>';
BEGIN;

CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;

CREATE TABLE public.marketplace_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace text NOT NULL CHECK (marketplace IN ('boyner', 'n11', 'beymen')),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  logo text CHECK (logo IS NULL OR (char_length(logo) <= 300000 AND logo ~ '^data:image/(png|jpeg|webp);base64,')),
  secret_id uuid NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sync_started_at timestamptz,
  last_synced_at timestamptz,
  last_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (marketplace, name)
);

CREATE TABLE public.marketplace_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.marketplace_stores(id) ON DELETE CASCADE,
  external_id text NOT NULL,
  order_number text NOT NULL,
  status text NOT NULL CHECK (status IN ('new', 'preparing', 'shipped', 'delivered', 'cancelled', 'awaiting', 'other')),
  raw_status text NOT NULL DEFAULT '',
  customer text NOT NULL DEFAULT '', -- Alıcı adı. Adres ve telefon saklanmaz.
  cargo_provider text NOT NULL DEFAULT '',
  cargo_code text NOT NULL DEFAULT '',
  ordered_at timestamptz,
  ship_by timestamptz,
  total numeric,
  currency text NOT NULL DEFAULT 'TRY',
  lines jsonb NOT NULL DEFAULT '[]'::jsonb,
  synced_at timestamptz NOT NULL DEFAULT now(),
  -- Yalnızca WMS'e ait hazırlık bilgisi; eşitleme bu sütunlara dokunmaz.
  prepared_at timestamptz,
  prepared_by uuid,
  UNIQUE (store_id, external_id)
);
CREATE INDEX marketplace_orders_ordered_idx ON public.marketplace_orders (ordered_at DESC NULLS LAST);

ALTER TABLE public.marketplace_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketplace_stores, public.marketplace_orders FROM PUBLIC, anon, authenticated, service_role;
-- Sunucu mağaza ekleyemez ve silemez; ekleme yalnızca aşağıdaki fonksiyondan geçer.
GRANT SELECT, UPDATE (sync_started_at, last_synced_at, last_error) ON public.marketplace_stores TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.marketplace_orders TO service_role;

-- Mağazayı ve anahtarını birlikte kaydeder. Rol, istemciden değil profilden okunur.
CREATE FUNCTION public.marketplace_store_create(
  p_actor uuid, p_marketplace text, p_name text, p_logo text, p_credentials jsonb
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  new_id uuid := gen_random_uuid();
  new_secret uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_actor AND p.role::text = 'Developer') THEN
    RAISE EXCEPTION 'Mağaza ekleme yetkisi yok.' USING ERRCODE = '42501';
  END IF;
  new_secret := vault.create_secret(p_credentials::text, 'marketplace_store_' || new_id::text, 'WMS pazaryeri anahtarı');
  INSERT INTO public.marketplace_stores (id, marketplace, name, logo, secret_id, created_by)
  VALUES (new_id, p_marketplace, btrim(p_name), p_logo, new_secret, p_actor);
  RETURN new_id;
END $$;

-- Anahtarı yalnızca sunucuya, yalnızca etkin mağaza için verir.
CREATE FUNCTION public.marketplace_store_credentials(p_store uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.decrypted_secret::jsonb
  FROM public.marketplace_stores m JOIN vault.decrypted_secrets s ON s.id = m.secret_id
  WHERE m.id = p_store AND m.is_active
$$;

-- Mağaza silinince anahtarı da kasadan silinir.
CREATE FUNCTION public.marketplace_store_forget_secret() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM vault.secrets WHERE id = OLD.secret_id;
  RETURN OLD;
END $$;
CREATE TRIGGER marketplace_store_forget_secret AFTER DELETE ON public.marketplace_stores
  FOR EACH ROW EXECUTE FUNCTION public.marketplace_store_forget_secret();

REVOKE ALL ON FUNCTION public.marketplace_store_create(uuid, text, text, text, jsonb),
  public.marketplace_store_credentials(uuid), public.marketplace_store_forget_secret()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketplace_store_create(uuid, text, text, text, jsonb),
  public.marketplace_store_credentials(uuid) TO service_role;

-- Menü ve sayfa yetkisi. Hiçbir role izin verilmez; Developer dışındaki roller
-- sipariş ekranını rol ayarlarından alır.
INSERT INTO public.system_modules (id, name, path, parent_id, sort_order, is_active, icon) VALUES
  ('marketplaces', 'Pazaryerleri', '/management/marketplaces', NULL, 50, true, 'Store'),
  ('marketplace_orders', 'Pazaryeri Siparişleri', '/management/marketplaces', 'marketplaces', 1, true, NULL),
  ('marketplace_stores', 'Mağaza Yönetimi', '/management/marketplaces/stores', 'marketplaces', 2, true, NULL)
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
COMMIT;
