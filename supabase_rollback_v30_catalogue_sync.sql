begin;
alter table public.order_items disable trigger require_sellable_order_item;
create or replace function public.admin_initialize_color_variants(
  p_product_id bigint, p_product jsonb, p_variants jsonb
) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_product public.products;
  v_edit public.products;
  v_count integer;
  v_sum bigint;
begin
  if private.is_admin() is not true then
    raise exception 'Only administrators can initialize color inventory';
  end if;
  select * into strict v_product from public.products where id = p_product_id for update;
  if exists (select 1 from public.product_variants where product_id = p_product_id) then
    raise exception 'Variants already exist. Reload the product.';
  end if;
  v_edit := jsonb_populate_record(v_product, p_product);
  if coalesce(cardinality(v_edit.colors),0) = 0 or jsonb_typeof(p_variants) is distinct from 'array' then
    raise exception 'Enter a stock count for each color';
  end if;
  select count(*), sum(v.stock) into v_count,v_sum
    from jsonb_populate_recordset(null::public.product_variants, p_variants) v
    where v.stock >= 0 and v.price >= 0 and v.is_active and trim(v.sku) <> ''
      and trim(v.variant_label) <> '' and v.attributes->>'color' = any(v_edit.colors);
  if v_count <> jsonb_array_length(p_variants) or v_count <> cardinality(v_edit.colors)
     or (select count(distinct lower(x->'attributes'->>'color')) from jsonb_array_elements(p_variants) x) <> v_count then
    raise exception 'Provide one valid active row per color';
  end if;
  if v_sum is distinct from v_product.stock::bigint then
    raise exception 'Color counts must match the current warehouse stock of %', v_product.stock;
  end if;
  insert into public.product_variants(product_id,sku,variant_label,attributes,price,stock,image,is_active)
    select p_product_id, v.sku, v.variant_label, v.attributes, v.price, v.stock, coalesce(v.image,''), true
    from jsonb_populate_recordset(null::public.product_variants, p_variants) v;
  update public.products set sku=v_edit.sku, name=v_edit.name, brand=v_edit.brand,
    price=v_edit.price, original_price=v_edit.original_price, category_id=v_edit.category_id,
    category=v_edit.category, image=v_edit.image, colors=v_edit.colors, color_images=v_edit.color_images,
    catalog_warning=v_edit.catalog_warning where id=p_product_id;
  if not found then raise exception 'Product could not be saved'; end if;
  return v_count;
end;
$$;
revoke all on function public.admin_initialize_color_variants(bigint,jsonb,jsonb) from public, anon;
grant execute on function public.admin_initialize_color_variants(bigint,jsonb,jsonb) to authenticated;
create or replace function public.record_stock_movement(
  p_product_id bigint,
  p_type text,
  p_qty integer,
  p_reference text,
  p_variant_id bigint default null::bigint
)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_name text;
  v_label text := '';
  v_new_stock integer;
begin
  if not private.is_staff_or_admin() then
    raise exception 'Staff or Admin access required';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;
  if p_type not in ('Stock In', 'Stock Out') then
    raise exception 'Invalid movement type';
  end if;

  select name into v_name from public.products where id = p_product_id for update;
  if v_name is null then
    raise exception 'Product not found';
  end if;

  if p_variant_id is not null then
    select variant_label into v_label
    from public.product_variants
    where id = p_variant_id and product_id = p_product_id
    for update;
    if v_label is null then
      raise exception 'Variant not found for product';
    end if;

    if p_type = 'Stock Out' then
      update public.product_variants
      set stock = stock - p_qty
      where id = p_variant_id and stock >= p_qty
      returning stock into v_new_stock;
      if v_new_stock is null then
        raise exception 'Insufficient variant stock for Stock Out';
      end if;
    else
      update public.product_variants
      set stock = stock + p_qty
      where id = p_variant_id
      returning stock into v_new_stock;
    end if;

    update public.products
    set stock = coalesce((select sum(stock) from public.product_variants where product_id = p_product_id and is_active), 0)
    where id = p_product_id;
  else
    if p_type = 'Stock Out' then
      update public.products
      set stock = stock - p_qty
      where id = p_product_id and stock >= p_qty
      returning stock into v_new_stock;
      if v_new_stock is null then
        raise exception 'Insufficient product stock for Stock Out';
      end if;
    else
      update public.products
      set stock = stock + p_qty
      where id = p_product_id
      returning stock into v_new_stock;
    end if;
  end if;

  insert into public.stock_movements (product_id, variant_id, variant_label, product_name, type, qty, reference, created_by)
  values (p_product_id, p_variant_id, v_label, v_name, p_type, p_qty, coalesce(p_reference, ''), (select auth.uid()));

  return v_new_stock;
end;
$function$;
revoke execute on function public.admin_update_catalogue_product(bigint,jsonb,jsonb,jsonb) from authenticated;
commit;
