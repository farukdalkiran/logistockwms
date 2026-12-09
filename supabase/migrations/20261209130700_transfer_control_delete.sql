-- Invoker RPC: only the existing Developer role may remove untouched waiting transfers.
-- Does not read or write stocks. No existing transfer is changed by installation.
create or replace function public.wms_delete_unprocessed_transfer(p_transfer_id uuid,p_reason text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  tr public.transfers%rowtype;
  snapshot jsonb;
  actor uuid := auth.uid();
  source_id uuid;
begin
  if actor is null or not exists(select 1 from public.profiles p where p.id=actor and p.role::text='Developer') then
    raise exception 'Transfer silme yetkiniz yok.';
  end if;
  if p_reason is null or length(btrim(p_reason))<5 or length(btrim(p_reason))>300 then
    raise exception 'Silme gerekçesi 5-300 karakter olmalıdır.';
  end if;
  select * into tr from public.transfers where id=p_transfer_id for update;
  if not found or tr.status is distinct from 'Bekliyor' or tr.shipped_at is not null then
    raise exception 'Yalnızca sevk edilmemiş bekleyen evrak silinebilir.';
  end if;
  select b.id into source_id from public.branches b where b.id::text=tr.from_branch_id;
  if source_id is null then raise exception 'Kaynak şube doğrulanamadı.'; end if;
  perform 1 from public.transfer_items i where i.transfer_id=tr.id for update;
  if exists(select 1 from public.scan_logs s where s.transfer_id=tr.id)
     or exists(select 1 from public.transfer_items i where i.transfer_id=tr.id and
       (coalesce(i.sent_qty,0)<>0 or coalesce(i.received_qty,0)<>0 or i.status is distinct from 'Bekliyor')) then
    raise exception 'Okutma veya ürün hareketi bulunan transfer silinemez.';
  end if;
  select jsonb_build_object('transfer',to_jsonb(tr),'items',coalesce(jsonb_agg(to_jsonb(i) order by i.id),'[]'::jsonb))
    into snapshot from public.transfer_items i where i.transfer_id=tr.id;
  insert into public.transaction_logs(branch_id,employee_id,action_type,description,old_value,new_value)
  values(source_id,null,'TRANSFER_MANUAL_DELETED',format('%s transferi yetkili kullanıcı tarafından silindi. Gerekçe: %s',tr.transfer_code,btrim(p_reason)),snapshot::text,jsonb_build_object('status','Silindi','reason',btrim(p_reason),'actor_auth_id',actor)::text);
  delete from public.transfers where id=tr.id and status='Bekliyor';
  if not found then raise exception 'Transfer silinemedi.'; end if;
end;
$$;
revoke all on function public.wms_delete_unprocessed_transfer(uuid,text) from public, anon;
grant execute on function public.wms_delete_unprocessed_transfer(uuid,text) to authenticated;
