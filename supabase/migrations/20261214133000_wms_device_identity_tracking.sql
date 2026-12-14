-- Browser-scoped WMS device identity and event history.
-- A device key represents one browser profile, not a verified physical computer.
create table if not exists public.wms_devices (
  id uuid primary key default gen_random_uuid(),
  device_key uuid not null unique,
  device_type text not null default 'unknown'
    check (device_type in ('desktop','mobile','tablet','unknown')),
  device_label text not null default 'Bilinmeyen cihaz',
  browser_name text not null default 'Bilinmiyor',
  os_name text not null default 'Bilinmiyor',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wms_device_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null references public.wms_devices(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  event_type text not null check (event_type in ('LOGIN','ANNOUNCEMENT_READ')),
  announcement_id uuid references public.wms_announcements(id) on delete cascade,
  announcement_revision integer,
  created_at timestamptz not null default now(),
  constraint wms_device_events_announcement_context_check check (
    (event_type = 'ANNOUNCEMENT_READ' and announcement_id is not null and announcement_revision is not null)
    or
    (event_type = 'LOGIN' and announcement_id is null and announcement_revision is null)
  )
);

create index if not exists wms_device_events_branch_login_idx
  on public.wms_device_events (branch_id, created_at desc)
  where event_type = 'LOGIN';
create index if not exists wms_device_events_user_device_idx
  on public.wms_device_events (user_id, device_id, event_type, created_at desc);
create index if not exists wms_device_events_announcement_idx
  on public.wms_device_events (announcement_id, announcement_revision, user_id, created_at desc)
  where event_type = 'ANNOUNCEMENT_READ';

alter table public.wms_devices enable row level security;
alter table public.wms_device_events enable row level security;
revoke all on table public.wms_devices from public, anon, authenticated;
revoke all on table public.wms_device_events from public, anon, authenticated;
grant select, insert, update on table public.wms_devices to service_role;
grant select, insert on table public.wms_device_events to service_role;
