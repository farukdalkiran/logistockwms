ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS trendyol_target_net_amount numeric(12,2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_trendyol_target_net_amount_nonnegative'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_trendyol_target_net_amount_nonnegative
      CHECK (
        trendyol_target_net_amount IS NULL
        OR trendyol_target_net_amount >= 0
      );
  END IF;
END
$$;

COMMENT ON COLUMN public.products.trendyol_target_net_amount IS
  'Trendyol Plus komisyon ve kargo kesintilerinden sonra ürün için hedeflenen elde kalacak tutar (TRY).';

INSERT INTO public.system_modules
  (id, name, path, parent_id, sort_order, is_active)
VALUES
  ('trendyol_plus_tariff', 'Trendyol Plus Komisyon', '/management/trendyol-plus', 'products', 7, true),
  ('lego_price_import', 'LEGO Fiyat Güncelleme', '/management/lego-price-update', 'products', 8, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  path = EXCLUDED.path,
  parent_id = EXCLUDED.parent_id,
  sort_order = EXCLUDED.sort_order,
  is_active = true;

UPDATE public.roles
SET permissions = ARRAY(
  SELECT DISTINCT permission
  FROM unnest(
    COALESCE(permissions, ARRAY[]::text[])
    || ARRAY['trendyol_plus_tariff', 'lego_price_import']::text[]
  ) AS permission
)
WHERE role_code IN ('Admin', 'ADMNWH');
