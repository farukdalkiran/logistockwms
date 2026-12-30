-- Mağaza düzenleme: ad, logo, açık/kapalı durumu ve istenirse API anahtarı.
-- Anahtar yalnızca yenisiyle değiştirilebilir; kayıtlı olan panelden hâlâ okunamaz.
-- Yalnızca bir fonksiyon ekler, mevcut tabloları ve verileri değiştirmez.
BEGIN;

-- p_credentials NULL ise kayıtlı anahtar aynen kalır. Rol, istemciden değil profilden okunur.
CREATE OR REPLACE FUNCTION public.marketplace_store_update(
  p_actor uuid, p_store uuid, p_name text, p_logo text, p_is_active boolean, p_credentials jsonb
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_secret uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_actor AND p.role::text = 'Developer') THEN
    RAISE EXCEPTION 'Mağaza düzenleme yetkisi yok.' USING ERRCODE = '42501';
  END IF;
  -- Ad ve durum değişince ya da anahtar yenilenince sonraki eşitleme bir dakika beklemez.
  UPDATE public.marketplace_stores
    SET name = btrim(p_name), logo = p_logo, is_active = p_is_active, sync_started_at = NULL,
        last_error = CASE WHEN p_credentials IS NULL THEN last_error END
    WHERE id = p_store RETURNING secret_id INTO v_secret;
  IF v_secret IS NULL THEN
    RAISE EXCEPTION 'Mağaza bulunamadı.' USING ERRCODE = 'P0002';
  END IF;
  IF p_credentials IS NOT NULL THEN
    PERFORM vault.update_secret(v_secret, p_credentials::text);
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.marketplace_store_update(uuid, uuid, text, text, boolean, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketplace_store_update(uuid, uuid, text, text, boolean, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
