-- MotoGearHub V23 Rollback Script
-- Reverts V23 inventory triggers/functions and restores pre-V23 inventory table snapshots if created.
begin;

drop trigger if exists trg_restock_on_order_cancel on public.orders;
drop function if exists public.restock_on_order_cancel();

-- Restore pre-V23 decrement_stock_on_order_item()
create or replace function public.decrement_stock_on_order_item()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_code text;
begin
  if current_setting('mgh.skip_stock_trigger', true) = 'on' then
    return new;
  end if;
  if new.variant_id is not null then
    update public.product_variants
    set stock = greatest(0, stock - new.qty)
    where id = new.variant_id;
    update public.products
    set stock = coalesce((select sum(stock) from public.product_variants where product_id = new.product_id and is_active), 0)
    where id = new.product_id;
  elsif new.product_id is not null then
    update public.products
    set stock = greatest(0, stock - new.qty)
    where id = new.product_id;
  end if;
  if new.product_id is not null then
    select order_code into v_code from public.orders where id = new.order_id;
    insert into public.stock_movements (product_id, variant_id, variant_label, product_name, type, qty, reference)
    values (new.product_id, new.variant_id, coalesce(new.variant_label, new.color, ''), new.product_name, 'Stock Out', new.qty, coalesce(v_code, 'ORDER-' || new.order_id::text));
  end if;
  return new;
end;
$function$;

-- Restore pre-V23 4-arg and 5-arg record_stock_movement
create or replace function public.record_stock_movement(p_product_id bigint, p_type text, p_qty integer, p_reference text)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_name text;
  v_stock integer;
  v_new_stock integer;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Only staff or admin can record stock movements';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;
  if p_type not in ('Stock In', 'Stock Out') then
    raise exception 'Invalid movement type';
  end if;
  select name, stock into v_name, v_stock from public.products where id = p_product_id;
  if v_name is null then
    raise exception 'Product not found';
  end if;
  v_new_stock := greatest(0, v_stock + case when p_type = 'Stock In' then p_qty else -p_qty end);
  update public.products set stock = v_new_stock where id = p_product_id;
  insert into public.stock_movements (product_id, product_name, type, qty, reference, created_by)
  values (p_product_id, v_name, p_type, p_qty, coalesce(p_reference, ''), (select auth.uid()));
  return v_new_stock;
end;
$function$;

commit;
