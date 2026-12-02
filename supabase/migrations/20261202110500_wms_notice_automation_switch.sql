create table if not exists public.wms_notice_automation_settings (
 id boolean primary key default true check(id),
 attendance_enabled boolean not null default false,
 updated_at timestamptz not null default now()
);
insert into public.wms_notice_automation_settings(id) values(true) on conflict do nothing;
alter table public.wms_notice_automation_settings enable row level security;
revoke all on public.wms_notice_automation_settings from public,anon,authenticated;
grant select,update on public.wms_notice_automation_settings to service_role;
-- Scheduler checks the release/administrator switch before accessing attendance.
create or replace function wms_notice_private.run_attendance_schedule()
returns integer language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce((select attendance_enabled from public.wms_notice_automation_settings where id),false) then return 0; end if;
 return wms_notice_private.publish_attendance_reminders();
end;
$$;
revoke all on function wms_notice_private.run_attendance_schedule() from public,anon,authenticated;
select cron.schedule('wms-chatbot-attendance-reminders','0 6 * * *','select wms_notice_private.run_attendance_schedule()');
