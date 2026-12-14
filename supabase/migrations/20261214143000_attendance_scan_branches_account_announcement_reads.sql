alter table public.attendance
  add column if not exists check_in_scan_branch_id uuid
    references public.branches(id) on delete set null,
  add column if not exists check_out_scan_branch_id uuid
    references public.branches(id) on delete set null;

-- Preserve previously acknowledged device reads as a single account-level read.
insert into public.wms_announcement_reads (announcement_id, user_id, revision, read_at)
select
  announcement_id,
  user_id,
  max(announcement_revision) as revision,
  max(created_at) as read_at
from public.wms_device_events
where event_type = 'ANNOUNCEMENT_READ'
  and announcement_id is not null
  and announcement_revision is not null
group by announcement_id, user_id
on conflict (announcement_id, user_id) do update
set
  revision = greatest(public.wms_announcement_reads.revision, excluded.revision),
  read_at = greatest(public.wms_announcement_reads.read_at, excluded.read_at);

