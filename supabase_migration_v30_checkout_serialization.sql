-- Serialize retries with the same customer/key and acquire product rows in a
-- consistent order. The existing function still handles prices, payment proof,
-- inventory, order totals, and checkout writes.
begin;

alter function public.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text)
  set schema private;
revoke execute on function private.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text)
  from public, anon, authenticated;

create function public.place_order_secure(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_notes text,
  p_discount_code text,
  p_items jsonb,
  p_idempotency_key text default null,
  p_payment_reference text default '',
  p_payment_proof_path text default ''
) returns table(order_id bigint,order_code text,total numeric)
language plpgsql security definer set search_path = '' as $$
declare
  customer_id uuid := auth.uid();
  request_key text := nullif(btrim(coalesce(p_idempotency_key,'')),'');
  sorted_items jsonb := p_items;
begin
  if customer_id is null then raise exception 'Authentication required'; end if;
  if request_key is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(customer_id::text || ':' || request_key,0));
  end if;
  if jsonb_typeof(p_items)='array' then
    select coalesce(jsonb_agg(item order by item->>'product_id',item->>'variant_id',ordinal),'[]'::jsonb)
      into sorted_items from jsonb_array_elements(p_items) with ordinality as item_list(item,ordinal);
  end if;
  return query select result.order_id,result.order_code,result.total
  from private.place_order_secure(p_customer_name,p_customer_email,p_customer_phone,p_delivery_address,
    p_payment_method,p_notes,p_discount_code,sorted_items,p_idempotency_key,p_payment_reference,p_payment_proof_path) result;
end;
$$;

revoke all on function public.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text)
  from public, anon, authenticated;
grant execute on function public.place_order_secure(text,text,text,text,text,text,text,jsonb,text,text,text)
  to authenticated;

commit;
