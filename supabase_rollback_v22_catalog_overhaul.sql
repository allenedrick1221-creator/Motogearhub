-- MotoGearHub V22 Rollback Script (restores exact pre-V22 public.products snapshot)
begin;

update public.products set
  name = 'Spark Plug CR7HSA',
  brand = 'NGK',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Spark Plug CR7HSA by NGK, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 1 and sku = 'ENG-001';

update public.products set
  name = 'Drive Chain 428',
  brand = 'RK',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Drive Chain 428 by RK, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 2 and sku = 'ENG-002';

update public.products set
  name = 'Piston Kit Standard',
  brand = 'Daytona',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Piston Kit Standard by Daytona, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 3 and sku = 'ENG-003';

update public.products set
  name = 'Clutch Plate Set',
  brand = 'Yamaha Genuine',
  material = 'Composite friction material',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Clutch Plate Set by Yamaha Genuine, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 4 and sku = 'ENG-004';

update public.products set
  name = 'CNC Oil Filler Cap',
  brand = 'Driven Racing',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{"Red":"assets/products/ENG-005-red.jpg","Blue":"assets/products/ENG-005-blue.jpg","Gold":"assets/products/ENG-005-gold.jpg","Black":"assets/products/ENG-005.jpg","White":"assets/products/ENG-005-white.jpg"}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'CNC Oil Filler Cap by Driven Racing, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 5 and sku = 'ENG-005';

update public.products set
  name = 'Front Brake Pads',
  brand = 'Brembo',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Front Brake Pads by Brembo, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 6 and sku = 'BRK-001';

update public.products set
  name = 'Disc Rotor 220mm',
  brand = 'RCB',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Disc Rotor 220mm by RCB, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 7 and sku = 'BRK-002';

update public.products set
  name = 'Rear Shock Absorber',
  brand = 'YSS',
  material = 'Composite friction material',
  colors = array['Red','Gold','Black','White']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Rear Shock Absorber by YSS, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 8 and sku = 'BRK-003';

update public.products set
  name = 'Fork Seal Kit',
  brand = 'All Balls',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Fork Seal Kit by All Balls, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 9 and sku = 'BRK-004';

update public.products set
  name = 'CNC Adjustable Brake Lever',
  brand = 'Pazzo Racing',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'CNC Adjustable Brake Lever by Pazzo Racing, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 10 and sku = 'BRK-005';

update public.products set
  name = 'Tubeless Tire 90/80-17',
  brand = 'Michelin',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Tubeless Tire 90/80-17 by Michelin, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 11 and sku = 'TIR-001';

update public.products set
  name = 'Tubeless Tire 120/70-17',
  brand = 'Pirelli',
  material = 'Composite friction material',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Tubeless Tire 120/70-17 by Pirelli, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 12 and sku = 'TIR-002';

update public.products set
  name = 'Alloy Mag Wheel 17in',
  brand = 'RCB',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Gold']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Alloy Mag Wheel 17in by RCB, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 13 and sku = 'TIR-003';

update public.products set
  name = 'Inner Tube 2.75-17',
  brand = 'Maxxis',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Inner Tube 2.75-17 by Maxxis, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 14 and sku = 'TIR-004';

update public.products set
  name = 'CNC Valve Stem Caps, 2 pcs',
  brand = 'CNC Racing',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'CNC Valve Stem Caps, 2 pcs by CNC Racing, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 15 and sku = 'TIR-005';

update public.products set
  name = 'Battery 12V 5Ah',
  brand = 'Yuasa',
  material = 'Composite friction material',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Battery 12V 5Ah by Yuasa, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 16 and sku = 'ELE-001';

update public.products set
  name = 'LED Headlight Bulb H4',
  brand = 'Philips',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'LED Headlight Bulb H4 by Philips, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 17 and sku = 'ELE-002';

update public.products set
  name = 'LED Turn Signal Set',
  brand = 'Daytona',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'LED Turn Signal Set by Daytona, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 18 and sku = 'ELE-003';

update public.products set
  name = 'Electric Horn 12V',
  brand = 'Denso',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Electric Horn 12V by Denso, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 19 and sku = 'ELE-004';

update public.products set
  name = 'CNC Bar-End LED Turn Signals',
  brand = 'Rizoma',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'CNC Bar-End LED Turn Signals by Rizoma, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 20 and sku = 'ELE-005';

update public.products set
  name = 'Engine Oil 10W-40, 1L',
  brand = 'Motul',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Engine Oil 10W-40, 1L by Motul, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 21 and sku = 'OIL-001';

update public.products set
  name = 'Gear Oil 80W-90',
  brand = 'Castrol',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Gear Oil 80W-90 by Castrol, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 22 and sku = 'OIL-002';

update public.products set
  name = 'Brake Fluid DOT 4',
  brand = 'Motul',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Brake Fluid DOT 4 by Motul, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 23 and sku = 'OIL-003';

update public.products set
  name = 'Chain Lube 400ml',
  brand = 'Motul',
  material = 'Composite friction material',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Chain Lube 400ml by Motul, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 24 and sku = 'OIL-004';

update public.products set
  name = 'CNC Magnetic Drain Plug',
  brand = 'Gilles Tooling',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'CNC Magnetic Drain Plug by Gilles Tooling, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 25 and sku = 'OIL-005';

update public.products set
  name = 'Full-Face Helmet',
  brand = 'HJC',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Full-Face Helmet by HJC, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 26 and sku = 'HEL-001';

update public.products set
  name = 'Riding Gloves',
  brand = 'Alpinestars',
  material = 'Forged aluminum',
  colors = array['Black','White','Red']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Riding Gloves by Alpinestars, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 27 and sku = 'HEL-002';

update public.products set
  name = 'Riding Jacket',
  brand = 'Dainese',
  material = 'Composite friction material',
  colors = array['Black','White','Red']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Riding Jacket by Dainese, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 28 and sku = 'HEL-003';

update public.products set
  name = 'Rain Suit Set',
  brand = 'Raider',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Rain Suit Set by Raider, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 29 and sku = 'HEL-004';

update public.products set
  name = 'CNC Helmet Lock Hook',
  brand = 'CNC Racing',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'CNC Helmet Lock Hook by CNC Racing, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 30 and sku = 'HEL-005';

update public.products set
  name = 'Slip-On Muffler',
  brand = 'Yoshimura',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Slip-On Muffler by Yoshimura, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 31 and sku = 'EXH-001';

update public.products set
  name = 'Air Filter Element',
  brand = 'K&N',
  material = 'Composite friction material',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Air Filter Element by K&N, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 32 and sku = 'EXH-002';

update public.products set
  name = 'Pod Filter',
  brand = 'Daytona',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Pod Filter by Daytona, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 33 and sku = 'EXH-003';

update public.products set
  name = 'Exhaust Gasket Set',
  brand = 'Athena',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Exhaust Gasket Set by Athena, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 34 and sku = 'EXH-004';

update public.products set
  name = 'CNC Exhaust Hanger Bracket',
  brand = 'Driven Racing',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'CNC Exhaust Hanger Bracket by Driven Racing, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 35 and sku = 'EXH-005';

update public.products set
  name = 'Side Mirror Set',
  brand = 'Rizoma',
  material = 'Composite friction material',
  colors = array['Black','White','Gold']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Side Mirror Set by Rizoma, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 36 and sku = 'BOD-001';

update public.products set
  name = 'Handle Grips',
  brand = 'Domino',
  material = 'Nickel alloy and ceramic',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'Handle Grips by Domino, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 37 and sku = 'BOD-002';

update public.products set
  name = 'Phone Holder',
  brand = 'Quad Lock',
  material = 'Hardened steel',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Yamaha','Suzuki']::text[],
  description = 'Phone Holder by Quad Lock, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 38 and sku = 'BOD-003';

update public.products set
  name = 'Windshield Visor',
  brand = 'Givi',
  material = 'Forged aluminum',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Kawasaki']::text[],
  description = 'Windshield Visor by Givi, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 39 and sku = 'BOD-004';

update public.products set
  name = 'CNC Fuel Tank Cap',
  brand = 'Rizoma',
  material = '6061 aluminum, CNC machined',
  colors = array['Black','White','Red','Gold','Blue']::text[],
  color_images = '{}'::jsonb,
  compatibility = array['Honda','Yamaha']::text[],
  description = 'CNC Fuel Tank Cap by Rizoma, selected for dependable daily riding and workshop use. Built to meet demanding road conditions with straightforward fitment and durable performance.'
where id = 40 and sku = 'BOD-005';

alter table public.products drop column if exists fit_models, drop column if exists catalog_warning;

commit;
