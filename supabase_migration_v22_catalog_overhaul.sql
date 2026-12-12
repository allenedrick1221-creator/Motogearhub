-- MotoGearHub V22 — Full Product Catalog Overhaul Migration
-- Safe & non-destructive: preserves all 40 product IDs (1..40), SKUs, prices, stock quantities, and order history.
-- DO NOT run on production until reviewed and approved.

alter table public.products
  add column if not exists fit_models text[] not null default '{}'::text[],
  add column if not exists catalog_warning text not null default '';

update public.products set fit_models = '{}'::text[], catalog_warning = '' where id between 1 and 40;

-- 1. Engine Parts (IDs 1..5)
update public.products set
  material = 'Nickel-alloy center electrode, alumina ceramic insulator',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'NGK CR7HSA (4549) standard resistor spark plug (10mm thread, 12.7mm reach, 16mm hex). Verify exact spark plug heat range and thread fitment in your motorcycle owner''s manual before ordering.'
where id = 1 and sku = 'ENG-001';

update public.products set
  name = 'Drive Chain 428HSB',
  material = 'Heat-treated carbon alloy steel (428HSB heavy-duty)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  description = 'RK 428HSB heavy-duty non-O-ring motorcycle drive chain constructed from heat-treated alloy steel for commuter and underbone motorcycles. Verify required link count for your sprocket setup.'
where id = 2 and sku = 'ENG-002';

update public.products set
  brand = 'Parker Racing',
  material = 'Cast aluminum alloy with steel piston rings',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki'],
  description = 'Standard-bore replacement piston kit (product image shows Parker Racing / Bucci packaging) including piston, rings, wrist pin, and circlips. Verify exact bore diameter and engine code before ordering.'
where id = 3 and sku = 'ENG-003';

update public.products set
  material = 'Stamped steel plate (Yamaha OEM 2LP-E6324-00)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha'],
  fit_models = array['Mio i 125'],
  description = 'Yamaha Genuine OEM clutch plate (part 2LP-E6324-00, PLATE, CLUTCH 2). Verified fitment for Yamaha Mio i 125; confirm part number before ordering for other models.'
where id = 4 and sku = 'ENG-004';

update public.products set
  brand = 'Yoshimura',
  material = '6061-T6 billet aluminum, CNC-machined & anodized',
  colors = array['Black','White','Red','Gold','Blue'],
  color_images = '{"Black":"assets/products/ENG-005.jpg","White":"assets/products/ENG-005-white.jpg","Red":"assets/products/ENG-005-red.jpg","Gold":"assets/products/ENG-005-gold.jpg","Blue":"assets/products/ENG-005-blue.jpg"}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  description = 'Yoshimura CNC-machined billet aluminum oil filler cap (product images show Yoshimura-engraved cap) with safety-wire hole. Available in Black, White/Silver, Red, Gold, and Blue. Verify engine oil cap thread pitch before ordering.'
where id = 5 and sku = 'ENG-005';

-- 2. Brakes and Suspension (IDs 6..10)
update public.products set
  material = 'Sintered friction compound with copper-coated steel backing plate',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'Brembo front disc brake pad set formulated for predictable lever feel and consistent stopping power. Verify exact brake caliper pad shape before ordering.'
where id = 6 and sku = 'BRK-001';

update public.products set
  name = 'Disc Rotor 220mm (E-Series)',
  material = 'Heat-treated stainless steel',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'RCB E-Series 220mm drilled stainless steel brake disc rotor for heat dissipation and consistent braking response. Verify hub bolt pattern and rotor diameter before ordering.'
where id = 7 and sku = 'BRK-002';

update public.products set
  material = 'Alloy steel coil spring (Red) with aluminum piggyback reservoir body (Silver)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda'],
  description = 'YSS remote-reservoir rear shock absorber (shown in Red/Silver finish) with progressive coil spring and preload adjustability. Verify eye-to-eye length and mount type before ordering.'
where id = 8 and sku = 'BRK-003';

update public.products set
  material = 'Elastomer nitrile rubber (NBR) with garter spring',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'All Balls Racing front fork oil and dust seal kit designed to prevent fork oil leaks and keep out road debris. Verify stanchion tube diameter (mm) before ordering.'
where id = 9 and sku = 'BRK-004';

update public.products set
  material = '6061-T6 billet aluminum, CNC-machined (Black with Red adjuster)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'Pazzo Racing CNC-machined aluminum brake lever (shown in Black with Red 6-position reach adjuster). Verify master cylinder perch compatibility before ordering.'
where id = 10 and sku = 'BRK-005';

-- 3. Tires and Wheels (IDs 11..15)
update public.products set
  name = 'Tubeless Tire 90/80-17 (Pilot Street 2)',
  material = 'Reinforced silica rubber compound',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  fit_models = array['Sniper 155','Raider R150','Smash 115','R15','Rouser NS160'],
  description = 'Michelin Pilot Street 2 90/80-17 tubeless motorcycle tire with silica-reinforced tread compound for wet-road grip on 17-inch rims.'
where id = 11 and sku = 'TIR-001';

update public.products set
  name = 'Tubeless Tire 70/90-17 (Diablo Rosso Sport)',
  material = 'Sport-touring rubber compound',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  fit_models = array['Sniper 155','Raider R150','Smash 115'],
  description = 'Pirelli Diablo Rosso Sport 70/90-17 tubeless motorcycle tire (tire label confirms 70/90-17 sizing) engineered for agile street handling on 17-inch wheels.'
where id = 12 and sku = 'TIR-002';

update public.products set
  material = 'Die-cast aluminum alloy (Gold finish)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'RCB 17-inch die-cast aluminum alloy mag wheel pair (shown in Gold finish). Verify axle diameter, hub width, and brake rotor mount before ordering.'
where id = 13 and sku = 'TIR-003';

update public.products set
  brand = 'Vimia',
  material = 'Butyl rubber with TR4 straight metal valve stem',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  fit_models = array['TMX 125','Barako II','Smash 115'],
  description = 'Vimia motorcycle inner tube (2.25/2.50/2.75/3.00-17 compatible, TR4 valve stem; image shows Vimia packaging) for 17-inch tube-type spoked wheels.'
where id = 14 and sku = 'TIR-004';

update public.products set
  material = '6061-T6 billet aluminum, anodized Red',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'CNC Racing machined aluminum Schrader valve stem caps (pair, shown in Red) to help protect tire valves from dust and moisture.'
where id = 15 and sku = 'TIR-005';

-- 4. Electrical and Lighting (IDs 16..20)
update public.products set
  name = 'Battery 12V (YT6A)',
  material = 'Lead-acid battery with ABS casing (Yuasa YT6A)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'Yuasa YT6A 12V motorcycle battery delivering dependable starting power. Verify battery tray dimensions and terminal polarity before ordering.'
where id = 16 and sku = 'ELE-001';

update public.products set
  material = 'Aluminum heatsink housing with polycarbonate lens',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  fit_models = array['TMX 125','Barako II','Rouser NS160'],
  description = 'Philips H4 LED motorcycle headlight bulb engineered for focused beam cut-off and low power draw. Verify H4 socket and DC headlight wiring before ordering.'
where id = 17 and sku = 'ELE-002';

update public.products set
  brand = 'Grey Orc',
  material = 'ABS housing with polycarbonate amber lens',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'Grey Orc compact 12V LED turn signal pair (image shows Grey Orc packaging) with bright amber output. Verify mounting stud size and flasher relay compatibility.'
where id = 18 and sku = 'ELE-003';

update public.products set
  material = 'Stamped steel diaphragm with ABS housing (110dB, 12V)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'Denso Power Tone 12V electric motorcycle horn set (110dB rating) for clear acoustic warning in urban traffic.'
where id = 19 and sku = 'ELE-004';

update public.products set
  material = 'Anodized aluminum housing (Black) with amber LED lens',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  description = 'Rizoma CNC-machined billet aluminum bar-end LED turn signals (shown in Black). Verify inner handlebar diameter (mm) before ordering.'
where id = 20 and sku = 'ELE-005';

-- 5. Oils and Fluids (IDs 21..25)
update public.products set
  name = 'Engine Oil 7100 4T 10W-40, 1L',
  material = '100% Synthetic 4-stroke motor oil (Motul 7100 4T, 10W-40, 1L)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'Motul 7100 4T 10W-40 100% synthetic motorcycle engine oil (1 liter) formulated for wet-clutch compatibility and high-temperature protection.'
where id = 21 and sku = 'OIL-001';

update public.products set
  name = 'Gear Oil Transmax Axle 80W-90',
  material = 'Extreme-pressure mineral gear lubricant (80W-90)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki'],
  catalog_warning = 'Pending verification: photo shows 4L container while listed price is ₱180. Purchasing is disabled until pack size and price are confirmed.',
  description = 'Castrol Transmax Axle 80W-90 gear lubricant (product image shows 4L container; confirm pack volume and viscosity requirement in your owner''s manual).'
where id = 22 and sku = 'OIL-002';

update public.products set
  name = 'Brake Fluid DOT 4 (RBF 600, 500ml)',
  material = '100% Synthetic polyglycol DOT 4 fluid (500ml)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  description = 'Motul RBF 600 Factory Line DOT 4 synthetic hydraulic brake fluid (500ml) engineered for high boiling-point stability in hydraulic brake systems.'
where id = 23 and sku = 'OIL-003';

update public.products set
  name = 'Chain Lube C2 Road 400ml',
  material = 'Aerosol synthetic chain lubricant (Motul C2, 400ml)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'Motul C2 Chain Lube Road (400ml aerosol) formulated to adhere to standard, O-ring, X-ring, and Z-ring motorcycle drive chains.'
where id = 24 and sku = 'OIL-004';

update public.products set
  material = 'CNC-machined billet aluminum (Silver) with magnetic tip',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'Gilles Tooling CNC-machined magnetic oil drain plug (shown in Silver). Verify thread size and pitch (e.g., M12x1.5 or M14x1.5) before ordering.'
where id = 25 and sku = 'OIL-005';

-- 6. Helmets and Riding Gear (IDs 26..30)
update public.products set
  material = 'Polycarbonate composite shell with EPS liner (White)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  catalog_warning = 'Pending verification: helmet sizing (M/L/XL) and safety certification (ECE/DOT) are unconfirmed. Purchasing is disabled until verified.',
  description = 'HJC full-face street helmet (shown in White) with multi-channel ventilation and removable liner. Safety certification and head-size availability should be confirmed prior to purchase.'
where id = 26 and sku = 'HEL-001';

update public.products set
  material = 'Synthetic leather palm, breathable mesh, molded knuckle protector',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'Alpinestars short-cuff street riding gloves (shown in White/Black) with reinforced palm panels and knuckle armor.'
where id = 27 and sku = 'HEL-002';

update public.products set
  material = 'Abrasion-resistant textile with mesh panels',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'Dainese street riding jacket (shown in Black/White/Red) constructed from abrasion-resistant textile with zippered vents.'
where id = 28 and sku = 'HEL-003';

update public.products set
  material = 'Waterproof PVC-coated polyester',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'Raider two-piece waterproof motorcycle rain suit (jacket and pants) for wet-weather commuting. Colorway depends on available stock.'
where id = 29 and sku = 'HEL-004';

update public.products set
  material = '6061-T6 billet aluminum, anodized Black',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'CNC Racing aluminum wall/garage helmet hook (shown in Black) for hanging helmets and riding gear.'
where id = 30 and sku = 'HEL-005';

-- 7. Exhaust and Air Filters (IDs 31..35)
update public.products set
  material = 'Stainless steel canister with carbon-style end cap',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'Yoshimura slip-on exhaust muffler crafted from corrosion-resistant stainless steel. Verify mid-pipe inlet diameter and model-specific bracket fitment before ordering.'
where id = 31 and sku = 'EXH-001';

update public.products set
  material = 'Pleated filter media with urethane sealing frame',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki'],
  description = 'K&N round replacement air filter element engineered for consistent airflow and particulate filtration. Verify airbox dimensions before ordering.'
where id = 32 and sku = 'EXH-002';

update public.products set
  name = 'Scooter Air Filter Element',
  material = 'Pleated filter paper with molded orange urethane frame',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'Daytona flat-panel scooter air filter element (product image shows OEM-style flat panel filter, not a cone pod). Verify scooter airbox model before ordering.'
where id = 33 and sku = 'EXH-003';

update public.products set
  material = 'High-temperature composite gasket material',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'Athena replacement exhaust gasket engineered to seal exhaust joints and prevent exhaust leaks. Verify exact engine model fitment before ordering.'
where id = 34 and sku = 'EXH-004';

update public.products set
  material = '6061-T6 billet aluminum, anodized Black',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki'],
  description = 'Driven Racing CNC-machined aluminum exhaust hanger bracket (shown in Black). Verify subframe mounting hole spacing before ordering.'
where id = 35 and sku = 'EXH-005';

-- 8. Body Parts and Accessories (IDs 36..40)
update public.products set
  name = 'Side Mirror Set (Stealth Max Style)',
  material = 'Anodized aluminum housing (Black) with anti-glare glass',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha','Suzuki'],
  description = 'Rizoma Stealth Max style motorcycle side mirror set (shown in Black). Verify M8/M10 handlebar thread or fairing mount compatibility before ordering.'
where id = 36 and sku = 'BOD-001';

update public.products set
  material = 'Dual-compound thermoplastic rubber (TPR)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha','Suzuki','Kawasaki'],
  description = 'Domino 22mm motorcycle handlebar grips molded from vibration-damping dual-compound rubber for wet/dry palm traction.'
where id = 37 and sku = 'BOD-002';

update public.products set
  material = 'Glass-filled nylon with stainless steel hardware (Black)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki','Honda','Kawasaki'],
  description = 'Quad Lock handlebar motorcycle phone mount featuring a dual-stage locking mechanism for secure navigation on rough roads.'
where id = 38 and sku = 'BOD-003';

update public.products set
  material = 'Clear optical polycarbonate',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki','Yamaha'],
  description = 'Givi clear motorcycle windshield visor molded from optical polycarbonate to deflect wind and road spray. Verify mounting bracket fitment before ordering.'
where id = 39 and sku = 'BOD-004';

update public.products set
  material = '6061-T6 billet aluminum, CNC-machined (Silver)',
  colors = '{}',
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha'],
  description = 'Rizoma CNC-machined billet aluminum keyless fuel tank cap (shown in Silver). Verify fuel tank bolt pattern before ordering.'
where id = 40 and sku = 'BOD-005';

drop function if exists public.place_order_secure(text,text,text,text,text,text,text,jsonb);

-- 9. Server-side purchase restriction for unresolved/flagged products in checkout RPC (preserves V21 protections)
create or replace function public.place_order_secure(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_notes text,
  p_discount_code text,
  p_items jsonb,
  p_idempotency_key text default null::text
)
returns table(order_id bigint, order_code text, total numeric)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_existing record;
  v_item jsonb;
  v_pid bigint;
  v_vid bigint;
  v_qty integer;
  v_label text;
  v_prod record;
  v_var record;
  v_unit_price numeric(10,2);
  v_sku text;
  v_img text;
  v_subtotal numeric(10,2) := 0;
  v_discount numeric(10,2) := 0;
  v_delivery numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_code text;
  v_oid bigint;
  v_pay_status text;
  v_clean_pay text;
  v_resolved jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if nullif(trim(coalesce(p_idempotency_key, '')), '') is not null then
    select o.id, o.order_code, o.total into v_existing
    from public.orders o
    where o.user_id = v_uid and o.idempotency_key = trim(p_idempotency_key)
    limit 1;
    if v_existing.id is not null then
      return query select v_existing.id, v_existing.order_code, v_existing.total;
      return;
    end if;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;

  v_clean_pay := left(trim(coalesce(p_payment_method, 'Cash on Delivery')), 80);
  if v_clean_pay ~* '(cardNumber|cvv|cardCvv)' then
    raise exception 'Direct card credentials are not permitted';
  end if;

  perform set_config('mgh.skip_stock_trigger', 'on', true);

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pid := (v_item->>'product_id')::bigint;
    v_vid := nullif(v_item->>'variant_id', '')::bigint;
    v_qty := coalesce((v_item->>'qty')::integer, 0);
    v_label := coalesce(v_item->>'variant_label', '');

    if v_qty <= 0 then
      raise exception 'Invalid item quantity';
    end if;

    select * into v_prod from public.products where id = v_pid for update;
    if v_prod.id is null then
      raise exception 'Product % not found', v_pid;
    end if;

    if nullif(trim(coalesce(v_prod.catalog_warning, '')), '') is not null then
      raise exception 'Product % (%) is pending verification and cannot be purchased: %', v_prod.name, v_prod.sku, v_prod.catalog_warning;
    end if;

    if v_vid is not null then
      select * into v_var from public.product_variants
      where id = v_vid and product_id = v_pid and is_active = true
      for update;
      if v_var.id is null then
        raise exception 'Selected variant is unavailable for %', v_prod.name;
      end if;
      if v_var.stock < v_qty then
        raise exception 'Only % left in stock for % (%)', v_var.stock, v_prod.name, v_var.variant_label;
      end if;
      v_unit_price := v_var.price;
      v_sku := v_var.sku;
      v_label := v_var.variant_label;
      v_img := coalesce(nullif(v_var.image, ''), v_prod.image);

      update public.product_variants set stock = stock - v_qty where id = v_var.id;
      update public.products
      set stock = coalesce((select sum(stock) from public.product_variants where product_id = v_pid and is_active), 0)
      where id = v_pid;
    else
      if v_prod.stock < v_qty then
        raise exception 'Only % left in stock for %', v_prod.stock, v_prod.name;
      end if;
      v_unit_price := v_prod.price;
      v_sku := v_prod.sku;
      v_img := coalesce(nullif(v_prod.color_images->>v_label, ''), v_prod.image);

      update public.products set stock = stock - v_qty where id = v_pid;
    end if;

    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    v_resolved := v_resolved || jsonb_build_object(
      'product_id', v_pid,
      'variant_id', v_vid,
      'variant_label', v_label,
      'sku', v_sku,
      'product_name', v_prod.name,
      'image', v_img,
      'qty', v_qty,
      'price', v_unit_price
    );
  end loop;

  if upper(trim(coalesce(p_discount_code, ''))) = 'RIDEON10' then
    v_discount := round(v_subtotal * 0.10, 2);
  end if;

  if (v_subtotal - v_discount) >= 1500 then
    v_delivery := 0;
  else
    v_delivery := 49;
  end if;

  v_total := greatest(0, v_subtotal - v_discount + v_delivery);
  v_code := 'MGH-' || (1053 + floor(random() * 8900)::int)::text;
  v_pay_status := case when v_clean_pay ~* '^Cash on Delivery' then 'Unpaid' else 'Pending' end;

  insert into public.orders (
    order_code, user_id, customer_name, customer_email, customer_phone,
    delivery_address, payment_method, payment_status, notes, subtotal, delivery_fee, total, status, idempotency_key
  ) values (
    v_code, v_uid, trim(p_customer_name), trim(p_customer_email), trim(p_customer_phone),
    trim(p_delivery_address), v_clean_pay, v_pay_status, coalesce(p_notes, ''),
    greatest(0, v_subtotal - v_discount), v_delivery, v_total, 'Pending', nullif(trim(coalesce(p_idempotency_key, '')), '')
  ) returning id into v_oid;

  for v_item in select * from jsonb_array_elements(v_resolved) loop
    insert into public.order_items (
      order_id, product_id, variant_id, variant_label, sku, product_name, color, image, qty, price
    ) values (
      v_oid,
      (v_item->>'product_id')::bigint,
      nullif(v_item->>'variant_id', '')::bigint,
      coalesce(v_item->>'variant_label', ''),
      coalesce(v_item->>'sku', ''),
      v_item->>'product_name',
      coalesce(v_item->>'variant_label', ''),
      coalesce(v_item->>'image', ''),
      (v_item->>'qty')::integer,
      (v_item->>'price')::numeric
    );

    insert into public.stock_movements (
      product_id, variant_id, variant_label, product_name, type, qty, reference, created_by
    ) values (
      (v_item->>'product_id')::bigint,
      nullif(v_item->>'variant_id', '')::bigint,
      coalesce(v_item->>'variant_label', ''),
      v_item->>'product_name',
      'Stock Out',
      (v_item->>'qty')::integer,
      v_code,
      v_uid
    );
  end loop;

  delete from public.cart_items where user_id = v_uid;

  return query select v_oid, v_code, v_total;
end;
$function$;
