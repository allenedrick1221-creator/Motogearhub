-- Seed 3 Years of Mock Transactions into MotoGearHub (1,602 total)
-- Year 1 (2024): 512 transactions
-- Year 2 (2025): 523 transactions
-- Year 3 (2026): 567 transactions
-- Run this in Supabase Dashboard -> SQL Editor

do $$
declare
  v_has_trigger boolean;
  v_first_names text[] := array[
    'Juan','Maria','Jose','Ana','Carlo','Liza','Paolo','Bea','Miguel','Sofia',
    'Marco','Camille','Rafael','Patricia','Gabriel','Angela','Diego','Jasmine','Andres','Nicole',
    'Kevin','bianca','Joshua','Clarisse','Christian','Trisha','Adrian','Katrina','Daniel','Hannah'
  ];
  v_last_names text[] := array[
    'Santos','Reyes','Cruz','Bautista','Ocampo','Garcia','Mendoza','Torres','Tomas','Andres',
    'Navarro','Ramos','Villanueva','Aquino','Castillo','Mercado','Salazar','Dela Cruz','Fernandez','Gonzales',
    'Morales','Jimenez','Lim','Tan','Sy','Chua','Castro','Rivera','Diaz','Perez'
  ];
  v_cities text[] := array[
    'Quezon City, Metro Manila','Manila, Metro Manila','Makati City, Metro Manila','Pasig City, Metro Manila',
    'Taguig City, Metro Manila','Mandaluyong City, Metro Manila','Cebu City, Cebu','Davao City, Davao del Sur',
    'Antipolo, Rizal','Calamba, Laguna','Bacoor, Cavite','Iloilo City, Iloilo'
  ];
  v_streets text[] := array[
    '123 Katipunan Ave','45 Ayala Ave','88 España Blvd','210 Ortigas Ave','14 Shaw Blvd',
    '77 Taft Ave','305 Rizal Ave','52 Marcos Hwy','19 McArthur Hwy','64 Bonifacio High St'
  ];
  v_payments text[] := array['GCash','MariBank','PayPal','Credit / Debit Card','Cash on Delivery'];
  v_years int[] := array[2024, 2025, 2026];
  v_counts int[] := array[512, 523, 567];
  v_yi int;
  v_year int;
  v_target int;
  v_i int;
  v_start_ts timestamptz;
  v_end_ts timestamptz;
  v_ts timestamptz;
  v_fn text;
  v_ln text;
  v_full text;
  v_email text;
  v_phone text;
  v_addr text;
  v_pay text;
  v_status text;
  v_order_code text;
  v_order_id bigint;
  v_item_count int;
  v_j int;
  v_prod record;
  v_qty int;
  v_color text;
  v_subtotal numeric(10,2);
  v_delivery numeric(10,2);
  v_total numeric(10,2);
begin
  -- Remove previous seeded 3-year mock orders if re-running so counts stay exact
  delete from public.orders where order_code like 'MGH-Y1-%' or order_code like 'MGH-Y2-%' or order_code like 'MGH-Y3-%';

  -- Temporarily disable stock decrement trigger if present so product stock is preserved
  select exists(select 1 from pg_trigger where tgname = 'on_order_item_inserted') into v_has_trigger;
  if v_has_trigger then
    execute 'alter table public.order_items disable trigger on_order_item_inserted';
  end if;

  for v_yi in 1..3 loop
    v_year := v_years[v_yi];
    v_target := v_counts[v_yi];
    v_start_ts := make_timestamptz(v_year, 1, 1, 0, 0, 0, 'Asia/Manila');
    if v_year = 2026 then
      v_end_ts := make_timestamptz(2026, 12, 11, 20, 0, 0, 'Asia/Manila');
    else
      v_end_ts := make_timestamptz(v_year, 12, 31, 23, 59, 0, 'Asia/Manila');
    end if;

    for v_i in 1..v_target loop
      v_ts := v_start_ts + (random() * extract(epoch from (v_end_ts - v_start_ts))) * interval '1 second';
      v_fn := initcap(v_first_names[1 + floor(random() * array_length(v_first_names, 1))::int]);
      v_ln := v_last_names[1 + floor(random() * array_length(v_last_names, 1))::int];
      v_full := v_fn || ' ' || v_ln;
      v_email := lower(replace(v_fn, ' ', '')) || '.' || lower(replace(v_ln, ' ', '')) || v_i::text || '@example.com';
      v_phone := '09' || (17 + floor(random() * 12)::int)::text || lpad(floor(random() * 10000000)::int::text, 7, '0');
      v_addr := v_streets[1 + floor(random() * array_length(v_streets, 1))::int] || ', ' || v_cities[1 + floor(random() * array_length(v_cities, 1))::int];
      v_pay := v_payments[1 + floor(random() * array_length(v_payments, 1))::int];
      if v_pay = 'GCash' or v_pay = 'MariBank' then
        v_pay := v_pay || ' (' || v_phone || ')';
      elsif v_pay = 'PayPal' then
        v_pay := 'PayPal (' || v_email || ')';
      elsif v_pay = 'Credit / Debit Card' then
        v_pay := 'Credit / Debit Card (•••• ' || lpad(floor(random() * 10000)::int::text, 4, '0') || ')';
      end if;

      if v_year < 2026 then
        v_status := case when random() < 0.94 then 'Delivered' else 'Shipped' end;
      else
        v_status := case
          when random() < 0.72 then 'Delivered'
          when random() < 0.85 then 'Shipped'
          when random() < 0.94 then 'Processing'
          else 'Pending'
        end;
      end if;

      v_order_code := 'MGH-Y' || v_yi::text || '-' || lpad(v_i::text, 4, '0');

      insert into public.orders (
        order_code, user_id, customer_name, customer_email, customer_phone,
        delivery_address, payment_method, notes, subtotal, delivery_fee, total, status, created_at
      )
      values (
        v_order_code, null, v_full, v_email, v_phone,
        v_addr, v_pay, '', 0, 0, 0, v_status, v_ts
      )
      returning id into v_order_id;

      v_item_count := 1 + floor(random() * 3)::int;
      v_subtotal := 0;

      for v_j in 1..v_item_count loop
        select id, name, price, image, colors into v_prod
        from public.products
        order by random()
        limit 1;

        v_qty := 1 + floor(random() * 2)::int;
        if v_prod.colors is not null and array_length(v_prod.colors, 1) > 0 then
          v_color := v_prod.colors[1 + floor(random() * array_length(v_prod.colors, 1))::int];
        else
          v_color := '';
        end if;

        insert into public.order_items (order_id, product_id, product_name, color, image, qty, price)
        values (v_order_id, v_prod.id, v_prod.name, v_color, v_prod.image, v_qty, v_prod.price);

        v_subtotal := v_subtotal + (v_prod.price * v_qty);
      end loop;

      v_delivery := case when v_subtotal >= 1500 then 0 else 49 end;
      v_total := v_subtotal + v_delivery;

      update public.orders
      set subtotal = v_subtotal, delivery_fee = v_delivery, total = v_total
      where id = v_order_id;
    end loop;
  end loop;

  if v_has_trigger then
    execute 'alter table public.order_items enable trigger on_order_item_inserted';
  end if;
end $$;

-- Verify counts per year
select extract(year from created_at)::int as year, count(*) as transactions, sum(total) as total_sales
from public.orders
group by 1
order by 1;
