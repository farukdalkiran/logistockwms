-- Centralize the three Excel workflows beneath one top-level navigation folder.
-- Keep old URLs registered as hidden, permission-checked aliases so bookmarked links redirect safely.

-- Shift the existing top-level modules only on the first application.
UPDATE public.system_modules
SET sort_order = sort_order + 1
WHERE parent_id IS NULL
  AND id <> 'legacy_excel_redirects'
  AND sort_order >= 3
  AND NOT EXISTS (
    SELECT 1 FROM public.system_modules WHERE id = 'excel_engine'
  );

INSERT INTO public.system_modules
  (id, name, path, parent_id, sort_order, is_active, icon)
VALUES
  ('excel_engine', 'Excel Motoru', '/management/excel-motoru', NULL, 3, true, 'FileSpreadsheet'),
  ('legacy_excel_redirects', 'Legacy Excel Redirects', '/management/legacy-excel-redirects', NULL, 99, false, NULL)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  path = EXCLUDED.path,
  parent_id = EXCLUDED.parent_id,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  icon = EXCLUDED.icon;

INSERT INTO public.system_modules
  (id, name, path, parent_id, sort_order, is_active, icon)
VALUES
  ('lego_price_import', 'Ürün Fiyat Güncelleme', '/management/excel-motoru/urun-fiyat-guncelleme', 'excel_engine', 1, true, NULL),
  ('trendyol_plus_tariff', 'Trendyol Plus Komisyon', '/management/excel-motoru/trendyol-plus-komisyon', 'excel_engine', 2, true, NULL),
  ('hamurlabs_transfer', 'HamurLabs Transfer Planlayıcı', '/management/excel-motoru/hamurlabs-transfer', 'excel_engine', 3, true, NULL),
  ('legacy_lego_price_import', 'Legacy Ürün Fiyat Güncelleme', '/management/lego-price-update', 'legacy_excel_redirects', 1, true, NULL),
  ('legacy_trendyol_plus_tariff', 'Legacy Trendyol Plus Komisyon', '/management/trendyol-plus', 'legacy_excel_redirects', 2, true, NULL),
  ('legacy_hamurlabs_transfer', 'Legacy HamurLabs Transfer Planlayıcı', '/management/hamurlabs-transfer', 'legacy_excel_redirects', 3, true, NULL)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  path = EXCLUDED.path,
  parent_id = EXCLUDED.parent_id,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  icon = EXCLUDED.icon;

UPDATE public.roles
SET permissions = ARRAY(
  SELECT DISTINCT permission
  FROM unnest(
    COALESCE(permissions, ARRAY[]::text[])
    || ARRAY[
      'excel_engine',
      'lego_price_import',
      'trendyol_plus_tariff',
      'hamurlabs_transfer',
      'legacy_lego_price_import',
      'legacy_trendyol_plus_tariff',
      'legacy_hamurlabs_transfer'
    ]::text[]
  ) AS permission
)
WHERE role_code IN ('Admin', 'ADMNWH');
