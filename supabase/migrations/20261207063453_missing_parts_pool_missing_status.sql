alter table public.missing_parts_pool_deliveries drop constraint missing_parts_pool_deliveries_status_check, add constraint missing_parts_pool_deliveries_status_check check(status in ('pending','returned','cancelled','missing'));
CREATE OR REPLACE FUNCTION public.wms_pool_mark(p_delivery text, p_status text, p_actor uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d public.missing_parts_pool_deliveries%rowtype; existing public.cargo_records%rowtype; cid uuid; v jsonb; docs integer; names integer; matches integer; n integer; src text; stamp text;
begin
 if p_status not in ('returned','cancelled','missing') or p_actor is null then raise exception 'Geçersiz işlem'; end if;
 select * into d from public.missing_parts_pool_deliveries where delivery_number=p_delivery for update;
 if not found then raise exception 'Delivery Number havuzda bulunamadı'; end if;
 select count(distinct nullif(btrim(cells->>'SD Document'),'')), count(distinct nullif(lower(btrim(cells->>'Customer name')),'')),count(*) into docs,names,n from public.missing_parts_pool_rows where delivery_number=p_delivery;
 if docs<>1 or names>1 then raise exception 'SD Document eksik veya müşteri/SD çakışması var; kontrol gerekli'; end if;
 select jsonb_object_agg(k,val) into v from (select distinct on(k) k,val from public.missing_parts_pool_rows r cross join lateral jsonb_each_text(r.cells) j(k,val) where r.delivery_number=p_delivery and nullif(btrim(val),'') is not null order by k,r.id) s;
 select min(s) into src from public.missing_parts_pool_rows r cross join lateral unnest(r.sources) s where r.delivery_number=p_delivery;
 select count(*) into matches from public.cargo_records where delivery_number=p_delivery;
 if matches>1 then raise exception 'Ana tabloda birden fazla kayıt var; kontrol gerekli'; end if;
 select * into existing from public.cargo_records where delivery_number=p_delivery for update;
 if found then
  if existing.sd_document<>v->>'SD Document' or (nullif(btrim(existing.customer_name),'') is not null and nullif(v->>'Customer name','') is not null and lower(btrim(existing.customer_name))<>lower(btrim(v->>'Customer name'))) then raise exception 'Ana kargo kaydı ile müşteri/SD uyuşmuyor'; end if;
  cid:=existing.id;
 end if;
 stamp:=case when p_status='returned' then 'Geçici havuz: İADE' when p_status='missing' then 'Eksik bilgi' else 'Geçici havuz: İPTAL' end;
 if cid is null then
  insert into public.cargo_records(delivery_number,sd_document,customer_name,mobile_number,email,street,street_2,city,region,postal_code,country,item_count,file_name,is_returned,is_cancelled,missing_address,note)
  values(p_delivery,v->>'SD Document',v->>'Customer name',v->>'1st Mobile number',v->>'Email',v->>'Street',v->>'Street 2',v->>'City',v->>'Region',v->>'Postal Code',v->>'Country Code',n,src,p_status='returned',p_status='cancelled',p_status='missing',stamp) returning id into cid;
 else
  update public.cargo_records set is_returned=p_status='returned',is_cancelled=p_status='cancelled',missing_address=p_status='missing',
  note=case when position(stamp in coalesce(note,''))>0 then note else concat_ws(' — ',nullif(note,''),stamp) end,
  customer_name=coalesce(nullif(customer_name,''),v->>'Customer name'),mobile_number=coalesce(nullif(mobile_number,''),v->>'1st Mobile number'),email=coalesce(nullif(email,''),v->>'Email'),
  street=coalesce(nullif(street,''),v->>'Street'),street_2=coalesce(nullif(street_2,''),v->>'Street 2'),city=coalesce(nullif(city,''),v->>'City'),region=coalesce(nullif(region,''),v->>'Region'),postal_code=coalesce(nullif(postal_code,''),v->>'Postal Code'),country=coalesce(nullif(country,''),v->>'Country Code')
  where id=cid;
 end if;
 update public.missing_parts_pool_deliveries set status=p_status,processed_at=now(),processed_by=p_actor,cargo_record_id=cid where delivery_number=p_delivery;
 return cid;
end; $function$
;
