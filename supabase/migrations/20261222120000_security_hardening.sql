-- Güvenlik sıkılaştırması (bkz. GUVENLIK_DENETIMI.md: K3, Y6, Y7, Y8, O9).
-- Hiçbir satırı silmez veya değiştirmez; yalnızca erişim kurallarını düzenler.
-- Mevcut politikaları silmez; RESTRICTIVE politikalar onları yalnızca daraltır.
-- service_role ile çalışan sunucu işlemleri etkilenmez. Tekrar çalıştırılabilir.
BEGIN;

-- 1. Politikaların kullandığı kimlik yardımcıları (API'ye açık olmayan şemada).
CREATE SCHEMA IF NOT EXISTS wms_private;
REVOKE ALL ON SCHEMA wms_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA wms_private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION wms_private.actor_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.role::text FROM public.profiles p WHERE p.id = auth.uid()
$$;
CREATE OR REPLACE FUNCTION wms_private.actor_branch() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.branch_id::text FROM public.profiles p WHERE p.id = auth.uid()
$$;
-- Personel = rolü olan ve (Developer/Admin dışında) şubesi tanımlı profil.
-- Kendi kendine üye olan bir hesap bu koşulu sağlamaz.
CREATE OR REPLACE FUNCTION wms_private.is_staff() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid()
    AND coalesce(p.role::text, '') <> ''
    AND (p.role::text IN ('Developer', 'Admin') OR p.branch_id IS NOT NULL))
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA wms_private FROM PUBLIC, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA wms_private TO authenticated, service_role;

-- 2. Girişsiz (anon) erişim: uygulama hiçbir tabloyu girişsiz okumaz.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;

-- 3. Fonksiyonlar: anon/PUBLIC çalıştıramaz; authenticated ve service_role mevcut hakkını korur.
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig,
           has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_ok,
           has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_ok
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass
        AND d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f.sig);
    IF f.auth_ok THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig); END IF;
    IF f.service_ok THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig); END IF;
  END LOOP;

  -- Toplu silme/değiştirme yapan bakım işleri yalnızca sunucu ve zamanlanmış görevler içindir.
  FOR f IN
    SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('delete_old_transaction_logs', 'delete_old_scan_logs',
      'aylik_mesai_tamamla', 'update_annual_leaves', 'get_db_size')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END $$;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon;

-- 4. Her tabloda RLS açık ve yalnızca tanımlı personele açık.
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.oid::regclass AS name, c.relrowsecurity AS rls
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass
        AND d.objid = c.oid AND d.deptype = 'e')
  LOOP
    IF NOT t.rls THEN
      -- RLS kapalıydı: personelin bugünkü erişimi sürsün, dışarısı kapansın.
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t.name);
      EXECUTE format('DROP POLICY IF EXISTS wms_staff_access ON %s', t.name);
      EXECUTE format('CREATE POLICY wms_staff_access ON %s FOR ALL TO authenticated
        USING ((SELECT wms_private.is_staff())) WITH CHECK ((SELECT wms_private.is_staff()))', t.name);
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS wms_require_staff ON %s', t.name);
    EXECUTE format('CREATE POLICY wms_require_staff ON %s AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT wms_private.is_staff())) WITH CHECK ((SELECT wms_private.is_staff()))', t.name);
  END LOOP;
END $$;

-- 5. Tarayıcının hiç yazmadığı tablolar: yazma yalnızca sunucu işlemlerinden.
--    profiles burada olduğu için kimse kendi rolünü/şubesini değiştiremez.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON
  public.profiles, public.employees, public.branches, public.leave_requests,
  public.attendance_requests, public.erp_raw_shipments, public.aras_files
  FROM authenticated;
REVOKE DELETE, TRUNCATE ON public.attendance FROM authenticated;
-- İşlem kayıtları yalnızca eklenir; sonradan değiştirilemez ve silinemez.
REVOKE UPDATE, DELETE, TRUNCATE ON public.transaction_logs, public.scan_logs FROM authenticated;

-- 6. Rol kısıtları.
DO $$
DECLARE t text; op text;
BEGIN
  -- Yetki tabloları: okuma herkese (menü için), yazma yalnızca Developer/Admin.
  FOREACH t IN ARRAY ARRAY['roles', 'system_modules'] LOOP
    FOREACH op IN ARRAY ARRAY['INSERT', 'UPDATE', 'DELETE'] LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'wms_admin_' || lower(op), t);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s TO authenticated %s',
        'wms_admin_' || lower(op), t, op,
        CASE op WHEN 'INSERT' THEN 'WITH CHECK' ELSE 'USING' END
          || ' ((SELECT wms_private.actor_role()) IN (''Developer'', ''Admin''))');
    END LOOP;
  END LOOP;
END $$;

-- Kargo kayıtları: rolü ne olursa olsun kayıtlı her personel okur, ekler, düzenler ve siler.
-- Girişsiz ve kendi kendine üye olmuş hesaplar 2. ve 4. adımlarla dışarıda kalır.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cargo_records TO authenticated;
DROP POLICY IF EXISTS wms_cargo_staff ON public.cargo_records;
CREATE POLICY wms_cargo_staff ON public.cargo_records FOR ALL TO authenticated
  USING ((SELECT wms_private.is_staff())) WITH CHECK ((SELECT wms_private.is_staff()));

-- Mesai yazma: şube hesabı yalnızca kendi şubesine kayıt açar/kapatır.
DROP POLICY IF EXISTS wms_attendance_branch_insert ON public.attendance;
CREATE POLICY wms_attendance_branch_insert ON public.attendance AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((SELECT wms_private.actor_role()) IN ('Developer', 'Admin')
    OR branch_id::text = (SELECT wms_private.actor_branch()));
DROP POLICY IF EXISTS wms_attendance_branch_update ON public.attendance;
CREATE POLICY wms_attendance_branch_update ON public.attendance AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT wms_private.actor_role()) IN ('Developer', 'Admin')
    OR branch_id::text = (SELECT wms_private.actor_branch()));

-- 7. Gizli sütunlar oturum açmış kullanıcıya da kapalı.
--    Not: Bu iki tabloya eklenecek yeni sütunlar için ayrıca GRANT SELECT gerekir.
DO $$
DECLARE t text; hidden text[]; cols text;
BEGIN
  FOREACH t IN ARRAY ARRAY['employees', 'profiles'] LOOP
    hidden := CASE t WHEN 'employees' THEN ARRAY['password', 'pin_code', 'device_token'] ELSE ARRAY['temp_password'] END;
    SELECT string_agg(quote_ident(column_name), ', ') INTO cols FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = t AND column_name <> ALL (hidden);
    EXECUTE format('REVOKE SELECT ON public.%I FROM authenticated', t);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, t);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
