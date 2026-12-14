alter table public.wms_devices
  add column if not exists assigned_branch_id uuid
  references public.branches(id) on delete set null;

alter table public.wms_device_events
  add column if not exists session_id uuid;

alter table public.wms_device_events
  drop constraint if exists wms_device_events_event_type_check;

alter table public.wms_device_events
  add constraint wms_device_events_event_type_check
  check (event_type = any (array['LOGIN'::text, 'LOGOUT'::text, 'ANNOUNCEMENT_READ'::text]));

alter table public.wms_device_events
  drop constraint if exists wms_device_events_announcement_context_check;

alter table public.wms_device_events
  add constraint wms_device_events_announcement_context_check
  check (
    (event_type = 'ANNOUNCEMENT_READ' and announcement_id is not null and announcement_revision is not null)
    or
    (event_type in ('LOGIN', 'LOGOUT') and announcement_id is null and announcement_revision is null)
  );

create index if not exists idx_wms_device_events_session
  on public.wms_device_events (session_id, event_type, created_at desc)
  where session_id is not null;

create index if not exists idx_wms_device_events_daily_branch
  on public.wms_device_events (branch_id, event_type, created_at desc);
