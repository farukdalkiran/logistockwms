-- İade Talepleri ekranı ve kişiye özel sayfa yetkisi.
-- Roller aynı işi yapan herkese açılır; iade onayı gibi işler ise tek tek kişilere verilir.
-- Yetki verilen kişiler burada yazmaz, canlı veritabanında ayrıca eklenir.
BEGIN;

UPDATE public.system_modules SET sort_order = 3 WHERE id = 'marketplace_stores' AND sort_order = 2;
INSERT INTO public.system_modules (id, name, path, parent_id, sort_order, is_active, icon) VALUES
  ('marketplace_returns', 'İade Talepleri', '/management/marketplaces/returns', 'marketplaces', 2, true, NULL)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.user_module_grants (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module_id text NOT NULL REFERENCES public.system_modules(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, module_id)
);
ALTER TABLE public.user_module_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_module_grants FROM PUBLIC, anon, authenticated, service_role;
-- Kullanıcı yalnızca kendi yetkisini okur; uygulamadan kimse yetki ekleyemez.
GRANT SELECT ON public.user_module_grants TO authenticated, service_role;
DROP POLICY IF EXISTS user_module_grants_own ON public.user_module_grants;
CREATE POLICY user_module_grants_own ON public.user_module_grants
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Rol kuralı olduğu gibi kalır, yalnızca adı değişir; yeni işlev ona kişisel yetkiyi ekler.
DO $$ BEGIN
  IF to_regprocedure('public.wms_role_can_access_management_route(text)') IS NULL THEN
    ALTER FUNCTION public.wms_can_access_management_route(text) RENAME TO wms_role_can_access_management_route;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.wms_can_access_management_route(requested_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT coalesce(public.wms_role_can_access_management_route(requested_path), false) OR EXISTS (
    SELECT 1 FROM public.user_module_grants AS g
    JOIN public.system_modules AS sm ON sm.id = g.module_id
    WHERE g.user_id = auth.uid() AND sm.is_active
      AND rtrim(sm.path, '/') = rtrim(split_part(coalesce(requested_path, ''), '?', 1), '/')
  );
$function$;
REVOKE ALL ON FUNCTION public.wms_can_access_management_route(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.wms_can_access_management_route(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
