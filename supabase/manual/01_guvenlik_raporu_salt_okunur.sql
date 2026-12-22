-- SALT OKUNUR. Supabase > SQL Editor'da çalıştırın; hiçbir şeyi değiştirmez.
-- Tek tabloda döner: politikalar, girişsiz izinler, SECURITY DEFINER fonksiyonlar, tetikleyiciler.
SELECT 'politika' AS tur, schemaname || '.' || tablename AS nesne, policyname AS ad,
  concat_ws(' | ', permissive, cmd, roles::text, 'USING ' || qual, 'CHECK ' || with_check) AS detay
FROM pg_policies WHERE schemaname IN ('public', 'storage')
UNION ALL
SELECT 'rls-kapali', c.oid::regclass::text, '', '' FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
UNION ALL
SELECT 'anon-tablo-izni', table_name, '', string_agg(privilege_type, ',') FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee = 'anon' GROUP BY table_name
UNION ALL
SELECT 'fonksiyon', p.oid::regprocedure::text, CASE WHEN p.prosecdef THEN 'SECURITY DEFINER' ELSE 'invoker' END,
  concat('anon=', has_function_privilege('anon', p.oid, 'EXECUTE'), ' authenticated=', has_function_privilege('authenticated', p.oid, 'EXECUTE'))
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.prokind = 'f'
UNION ALL
SELECT 'view', c.oid::regclass::text, '', coalesce(c.reloptions::text, 'security_invoker YOK')
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
UNION ALL
SELECT 'tetikleyici', tgrelid::regclass::text, tgname, pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal
ORDER BY 1, 2, 3;
