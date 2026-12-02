-- Personal chatbot notices: existing branch announcements retain their audience.
alter table public.wms_announcements add column if not exists target_user_id uuid references auth.users(id) on delete cascade;
create index if not exists wms_announcement_personal_idx on public.wms_announcements(target_user_id,published_at desc) where target_user_id is not null;
drop policy if exists wms_announcement_read on public.wms_announcements;
create policy wms_announcement_read on public.wms_announcements for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and lower(p.role::text)='developer')
 or (deleted_at is null and is_active and published_at<=now() and (expires_at is null or expires_at>now())
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and
 ((target_user_id=p.id) or (target_user_id is null and ((target_branch_ids is null and (target_branch_id is null or target_branch_id=p.branch_id)) or p.branch_id=any(target_branch_ids))))))
);
drop policy if exists wms_reads_insert on public.wms_announcement_reads;
create policy wms_reads_insert on public.wms_announcement_reads for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.wms_announcements a join public.profiles p on p.id=(select auth.uid())
 where a.id=announcement_id and a.deleted_at is null and a.is_active and a.published_at<=now() and (a.expires_at is null or a.expires_at>now())
 and (a.target_user_id=p.id or (a.target_user_id is null and ((a.target_branch_ids is null and (a.target_branch_id is null or a.target_branch_id=p.branch_id)) or p.branch_id=any(a.target_branch_ids)))))
);
create schema if not exists wms_notice_private;
revoke all on schema wms_notice_private from public,anon,authenticated;
create or replace function wms_notice_private.monthly_gaps(as_of date)
returns table(employee_id text, employee_name text, missing_days text, missing_exits text)
language sql stable security invoker set search_path='' as $$
 with days as (
 select g::date d from pg_catalog.generate_series(date_trunc('month',as_of::timestamp), (as_of-1)::timestamp, interval '1 day') g
 where extract(isodow from g) between 1 and 5
 ), coverage as (
 select e.id::text eid,e.full_name::text ename,d.d,
 not exists(select 1 from public.attendance a where a.employee_id=e.id and a.check_in_time >= d.d::timestamp at time zone 'Europe/Istanbul' and a.check_in_time < (d.d+1)::timestamp at time zone 'Europe/Istanbul') as missing,
 exists(select 1 from public.attendance a where a.employee_id=e.id and a.check_in_time >= d.d::timestamp at time zone 'Europe/Istanbul' and a.check_in_time < (d.d+1)::timestamp at time zone 'Europe/Istanbul' and (a.check_out_time is null or a.status='AUTO_CLOSED_MISSING_OUT')) as missing_out
 from public.employees e cross join days d where e.is_active and e.id<>'00005' and (e.employment_date is null or d.d>=e.employment_date)
 and not exists(select 1 from public.wms_public_holidays h where h.holiday_date=d.d)
 and not exists(select 1 from public.leave_requests l where l.employee_id=e.id and l.status='APPROVED' and d.d between l.start_date and l.end_date and
 (case when jsonb_typeof(l.selected_dates)='array' then jsonb_array_length(l.selected_dates)=0 or l.selected_dates ? d.d::text else true end))
 and not exists(select 1 from public.attendance a where a.employee_id=e.id and a.check_in_time >= d.d::timestamp at time zone 'Europe/Istanbul' and a.check_in_time < (d.d+1)::timestamp at time zone 'Europe/Istanbul' and left(a.status,6)='LEAVE_')
 )
 select eid,ename,string_agg(to_char(d,'DD.MM'),', ' order by d) filter(where missing),string_agg(to_char(d,'DD.MM'),', ' order by d) filter(where missing_out)
 from coverage group by eid,ename having bool_or(missing or missing_out);
$$;
revoke all on function wms_notice_private.monthly_gaps(date) from public,anon,authenticated;
create or replace function wms_notice_private.publish_attendance_reminders()
returns integer language plpgsql security invoker set search_path='' as $$
declare
 today date := (now() at time zone 'Europe/Istanbul')::date;
 next_month date := (date_trunc('month',today::timestamp)+interval '1 month')::date;
 prefix text := 'chatbot-attendance-'||to_char(today,'YYYY-MM')||'-';
 changed integer;
begin
 -- Friday and the final three calendar days; no external request or polling.
 if extract(isodow from today)<>5 and next_month-today>3 then return 0; end if;
 with gaps as materialized (
 select *,concat_ws(' · ',case when missing_days is not null then 'Eksik gün: '||missing_days end,case when missing_exits is not null then 'Eksik çıkış: '||missing_exits end) detail
 from wms_notice_private.monthly_gaps(today)
 ), recipients as (
 select p.id, 'Eksik mesai kaydınız var'::text title, 'Bu aya ait kayıtlarınızı kontrol edin: '||g.detail body
 from public.profiles p join gaps g on g.employee_id=p.employee_id where lower(p.role::text)<>'developer'
 union all
 select p.id,'Ay içi eksik puantaj kontrolü',left('Eksik kayıtları bulunan personeller:'||chr(10)|| (select string_agg(g.employee_name||' — '||g.detail,chr(10) order by g.employee_name) from gaps),6000)
 from public.profiles p where lower(p.role::text)='developer' and exists(select 1 from gaps)
 ), saved as (
 insert into public.wms_announcements(seed_key,title,body,target_user_id,target_branch_ids,priority,published_at,expires_at,is_active)
 select prefix||r.id::text,r.title,r.body,r.id,array[]::uuid[],'IMPORTANT',now(),next_month::timestamp at time zone 'Europe/Istanbul',true from recipients r
 on conflict(seed_key) do update set title=excluded.title,body=excluded.body,revision=public.wms_announcements.revision+1,published_at=now(),updated_at=now(),expires_at=excluded.expires_at,is_active=true
 where public.wms_announcements.deleted_at is null and (public.wms_announcements.body is distinct from excluded.body or not public.wms_announcements.is_active)
 returning id
 ), closed as (
 update public.wms_announcements a set is_active=false,updated_at=now()
 where left(a.seed_key,length(prefix))=prefix and a.is_active and not exists(select 1 from recipients r where r.id=a.target_user_id)
 returning id
 ) select (select count(*) from saved)+(select count(*) from closed) into changed;
 return changed;
end;
$$;
revoke all on function wms_notice_private.publish_attendance_reminders() from public,anon,authenticated;
-- Activation is a separate release step: select cron.schedule('wms-chatbot-attendance-reminders','0 6 * * *','select wms_notice_private.publish_attendance_reminders()');
