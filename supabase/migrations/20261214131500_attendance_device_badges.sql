create sequence if not exists public.wms_device_code_seq start 1;

create or replace function public.wms_device_code_for_number(p_number bigint)
returns text
language plpgsql
immutable
strict
set search_path = pg_catalog
as $$
declare
  n bigint := p_number;
  result text := '';
begin
  if n < 1 then
    raise exception 'Device number must be positive';
  end if;
  while n > 0 loop
    n := n - 1;
    result := chr(65 + (n % 26)::integer) || result;
    n := n / 26;
  end loop;
  return result;
end;
$$;

alter table public.wms_devices
  add column if not exists device_code text;

with ranked as (
  select id, row_number() over (order by first_seen_at, created_at, id) as position
  from public.wms_devices
  where device_code is null
)
update public.wms_devices d
set device_code = public.wms_device_code_for_number(ranked.position)
from ranked
where ranked.id = d.id;

select setval(
  'public.wms_device_code_seq',
  greatest((select count(*) from public.wms_devices), 1),
  (select count(*) from public.wms_devices) > 0
);

alter table public.wms_devices
  alter column device_code
  set default public.wms_device_code_for_number(nextval('public.wms_device_code_seq'::regclass));

alter table public.wms_devices
  alter column device_code set not null;

create unique index if not exists wms_devices_device_code_uidx
  on public.wms_devices (device_code);

alter table public.attendance
  add column if not exists check_in_device_id uuid references public.wms_devices(id) on delete set null,
  add column if not exists check_out_device_id uuid references public.wms_devices(id) on delete set null,
  add column if not exists check_in_device_code text,
  add column if not exists check_out_device_code text;

