begin;

alter table public.products add column is_active boolean not null default true;

-- Extends the existing checkout safeguards inside the same transaction.
create function private.require_sellable_order_item()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  product public.products;
  variant public.product_variants;
  image_path text;
begin
  select * into product from public.products where id=new.product_id;
  if not found or not product.is_active or nullif(btrim(product.catalog_warning),'') is not null
    or nullif(btrim(product.name),'') is null or nullif(btrim(product.sku),'') is null
    or nullif(btrim(product.brand),'') is null or nullif(btrim(product.category),'') is null
    or nullif(btrim(product.image),'') is null or product.price is null or product.price <= 0 then
    raise exception 'Product is pending verification or inactive';
  end if;
  if new.variant_id is null then
    if coalesce(cardinality(product.colors),0)>0 or exists(
      select 1 from public.product_variants where product_id=product.id
    ) then
      raise exception 'Select a verified product variant';
    end if;
  else
    select * into variant from public.product_variants where id=new.variant_id and product_id=product.id;
    if not found or not variant.is_active or variant.price is null or variant.price <= 0
       or nullif(btrim(variant.sku),'') is null then
      raise exception 'Selected variant is unavailable or invalid';
    end if;
    if nullif(variant.attributes->>'color','') is not null then
      image_path := coalesce(nullif(btrim(variant.image),''),nullif(btrim(product.color_images->>(variant.attributes->>'color')),''));
      if image_path is null then raise exception 'Selected color requires a verified image'; end if;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.require_sellable_order_item() from public, anon, authenticated;
create trigger require_sellable_order_item before insert on public.order_items
for each row execute function private.require_sellable_order_item();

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
    where v.stock >= 0 and v.price > 0 and v.is_active and trim(v.sku) <> ''
      and trim(v.variant_label) <> '' and v.attributes->>'color' = any(v_edit.colors)
      and coalesce(nullif(btrim(v.image),''),nullif(btrim(v_edit.color_images->>(v.attributes->>'color')),'')) is not null;
  if v_count <> jsonb_array_length(p_variants) or v_count <> cardinality(v_edit.colors)
     or (select count(distinct lower(x->'attributes'->>'color')) from jsonb_array_elements(p_variants) x) <> v_count then
    raise exception 'Provide one active row with a unique SKU, positive price, image and stock count for each color';
  end if;
  if v_sum is distinct from v_product.stock::bigint then
    raise exception 'Color counts must match the current warehouse stock of %', v_product.stock;
  end if;
  insert into public.product_variants(product_id,sku,variant_label,attributes,price,stock,image,is_active)
    select p_product_id, v.sku, v.variant_label, v.attributes, v.price, v.stock, coalesce(nullif(btrim(v.image),''),v_edit.color_images->>(v.attributes->>'color')), true
    from jsonb_populate_recordset(null::public.product_variants, p_variants) v;
  update public.products set sku=v_edit.sku, name=v_edit.name, brand=v_edit.brand,
    price=v_edit.price, original_price=v_edit.original_price, category_id=v_edit.category_id,
    category=v_edit.category, image=v_edit.image, colors=v_edit.colors, color_images=v_edit.color_images,
    catalog_warning=v_edit.catalog_warning, is_active=v_edit.is_active where id=p_product_id;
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

  if p_variant_id is null and exists (
    select 1 from public.product_variants where product_id = p_product_id
  ) then
    raise exception 'Select a product variant to record this stock movement';
  end if;

  if p_variant_id is not null then
    select variant_label into v_label
    from public.product_variants
    where id = p_variant_id and product_id = p_product_id and is_active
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

-- Keep an editor save atomic and detect stock changes that happened while the
-- form was open. Omitted variants are retired with their IDs and stock intact.
create function public.admin_update_catalogue_product(
  p_product_id bigint, p_product jsonb, p_variants jsonb, p_expected jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  product public.products;
  edited public.products;
  prior public.product_variants;
  variant public.product_variants;
  expected_variants jsonb;
  using_variants boolean;
  adjustment integer;
  movement_label text;
begin
  if not coalesce(private.is_admin(),false) then raise exception 'Administrator access required'; end if;
  select * into strict product from public.products where id=p_product_id for update;
  select coalesce(jsonb_object_agg(id,stock),'{}'::jsonb)
    into expected_variants from public.product_variants where product_id=p_product_id;
  if p_expected->'variants' is distinct from expected_variants or
     (p_expected->>'stock')::integer is distinct from product.stock then
    raise exception 'Inventory changed while this product was open. Reload and check the counts.';
  end if;
  if jsonb_typeof(p_variants) is distinct from 'array' then raise exception 'Invalid variants'; end if;
  edited := jsonb_populate_record(product,p_product);
  using_variants := expected_variants <> '{}' or jsonb_array_length(p_variants)>0;
  if expected_variants = '{}' and using_variants and coalesce(cardinality(edited.colors),0)>0 then
    raise exception 'Initialize counted color stock before editing variants';
  end if;
  if exists (select 1 from jsonb_populate_recordset(null::public.product_variants,p_variants)
             group by lower(sku) having count(*)>1) or
     exists (select 1 from jsonb_populate_recordset(null::public.product_variants,p_variants)
             where id>0 group by id having count(*)>1) then
    raise exception 'Provide distinct variant IDs and SKUs';
  end if;
  for variant in select * from jsonb_populate_recordset(null::public.product_variants,p_variants)
  loop
    prior := null;
    if coalesce(variant.id,0)>0 then
      select * into strict prior from public.product_variants where id=variant.id and product_id=p_product_id for update;
    end if;
    if variant.stock is null or variant.stock<0 or variant.price is null or variant.price<=0
       or nullif(btrim(variant.sku),'') is null or nullif(btrim(variant.variant_label),'') is null
       or variant.is_active is null then
      raise exception 'Each variant needs a SKU, label, positive selling price and nonnegative stock';
    end if;
    if variant.is_active and nullif(variant.attributes->>'color','') is not null and
       coalesce(nullif(btrim(variant.image),''),nullif(btrim(edited.color_images->>(variant.attributes->>'color')),'')) is null then
      raise exception 'Active color variants need an image';
    end if;
    if prior.id is null then
      insert into public.product_variants(product_id,sku,variant_label,attributes,price,stock,image,is_active)
      values(p_product_id,variant.sku,variant.variant_label,coalesce(variant.attributes,'{}'),variant.price,
        variant.stock,coalesce(variant.image,''),variant.is_active) returning id into variant.id;
    else
      update public.product_variants set sku=variant.sku,variant_label=variant.variant_label,
        attributes=coalesce(variant.attributes,'{}'),price=variant.price,stock=variant.stock,
        image=coalesce(variant.image,''),is_active=variant.is_active where id=variant.id;
    end if;
    expected_variants := expected_variants - variant.id::text;
    adjustment := variant.stock - coalesce(prior.stock,0);
    if adjustment<>0 then
      movement_label := case when adjustment>0 then 'Stock In' else 'Stock Out' end;
      insert into public.stock_movements(product_id,variant_id,variant_label,product_name,type,qty,reference,created_by)
      values(p_product_id,variant.id,variant.variant_label,edited.name,movement_label,abs(adjustment),'Catalogue stock adjustment',auth.uid());
    end if;
  end loop;
  update public.product_variants set is_active=false
    where product_id=p_product_id and expected_variants ? id::text and is_active;
  if using_variants then
    select coalesce(sum(stock),0) into edited.stock from public.product_variants where product_id=p_product_id and is_active;
  elsif edited.stock is distinct from product.stock then
    if edited.stock is null or edited.stock<0 then raise exception 'Stock must be nonnegative'; end if;
    adjustment := edited.stock-product.stock;
    insert into public.stock_movements(product_id,product_name,type,qty,reference,created_by)
      values(p_product_id,edited.name,case when adjustment>0 then 'Stock In' else 'Stock Out' end,
        abs(adjustment),'Catalogue stock adjustment',auth.uid());
  end if;
  update public.products set sku=edited.sku,name=edited.name,brand=edited.brand,price=edited.price,
    original_price=edited.original_price,stock=edited.stock,category_id=edited.category_id,
    category=edited.category,image=edited.image,colors=edited.colors,color_images=edited.color_images,
    catalog_warning=edited.catalog_warning,is_active=edited.is_active where id=p_product_id;
end;
$$;
revoke all on function public.admin_update_catalogue_product(bigint,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.admin_update_catalogue_product(bigint,jsonb,jsonb,jsonb) to authenticated;

-- Existing RLS policies still govern what each subscriber can receive.
do $$
declare target text;
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime' and not puballtables) then
    foreach target in array array['products','product_variants','installation_bookings','stock_movements']
    loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=target) then
        execute format('alter publication supabase_realtime add table public.%I',target);
      end if;
    end loop;
  end if;
end;
$$;

commit;
