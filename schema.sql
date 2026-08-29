create table if not exists categories (
  id         serial primary key,
  name       text not null unique,
  emoji      text default '🍽',
  sort_order int  default 0,
  created_at timestamptz default now()
);

create table if not exists menu_items (
  id              serial primary key,
  name            text    not null,
  description     text,
  price           int     not null,
  category_id     int     references categories(id) on delete set null,
  available       boolean default true,
  is_popular      boolean default false,
  is_chefs_pick   boolean default false,
  is_vegetarian   boolean default false,
  is_new          boolean default false,
  is_gluten_free  boolean default false,
  image_url       text,
  calories        int,
  prep_time       text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

create table if not exists orders (
  id         serial primary key,
  table_ref  text not null,
  status     text default 'new'
               check (status in ('new', 'preparing', 'ready', 'done')),
  total      int  not null default 0,
  notes      text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists order_items (
  id           serial primary key,
  order_id     int references orders(id) on delete cascade,
  menu_item_id int references menu_items(id) on delete set null,
  item_name    text not null,
  item_price   int  not null,
  quantity     int  default 1
);

create table if not exists call_requests (
  id         serial primary key,
  table_ref  text not null,
  status     text default 'pending'
               check (status in ('pending', 'acknowledged')),
  created_at timestamptz default now()
);

-- Seed categories
insert into categories (name, emoji, sort_order) values
  ('Breakfast', '🥞', 1),
  ('Mains',     '🍗', 2),
  ('Drinks',    '🥤', 3),
  ('Desserts',  '🍮', 4)
on conflict (name) do nothing;

-- Seed menu items
insert into menu_items (name, description, price, category_id, available, is_popular, is_vegetarian, prep_time, calories, image_url) values
  ('Pancake stack',       'Buttermilk, maple syrup, seasonal berries', 28000, 1, true,  true,  true,  '15m', 420, 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=600&q=80'),
  ('Avocado toast',       'Sourdough, poached egg, chilli flakes',     24000, 1, true,  false, true,  '10m', 310, 'https://images.unsplash.com/photo-1588137378633-dea1336ce1e2?w=600&q=80'),
  ('Full English',        'Eggs, bacon, sausage, beans, toast',        38000, 1, false, false, false, '20m', 680, 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=600&q=80'),
  ('Grilled chicken',     'Herb-marinated, roasted veg, jus',          48000, 2, true,  true,  false, '25m', 520, 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=600&q=80'),
  ('Nile perch fillet',   'Pan-fried, lemon butter, matoke mash',      55000, 2, true,  false, false, '20m', 410, 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=600&q=80'),
  ('Garden salad bowl',   'Mixed greens, cherry tomato, tahini',       22000, 2, true,  false, true,  '5m',  180, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80'),
  ('Fresh passion juice', '100% local passionfruit, no sugar added',   12000, 3, true,  true,  true,  '3m',  95,  'https://images.unsplash.com/photo-1546173159-315724a31696?w=600&q=80'),
  ('Ugandan filter coffee','Single-origin Arabica, Rwenzori region',   10000, 3, true,  false, true,  '5m',  5,   'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600&q=80'),
  ('Malva pudding',       'Warm, creamy custard, caramel sauce',       18000, 4, true,  true,  true,  '10m', 380, 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=600&q=80'),
  ('Vanilla ice cream',   'Two scoops, wafer, chocolate drizzle',      14000, 4, true,  false, true,  '2m',  220, 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&q=80');

-- Row Level Security
alter table categories     enable row level security;
alter table menu_items     enable row level security;
alter table orders         enable row level security;
alter table order_items    enable row level security;
alter table call_requests  enable row level security;

create policy "public read categories"     on categories     for select using (true);
create policy "public read menu items"     on menu_items     for select using (true);
create policy "public insert orders"       on orders         for insert with check (true);
create policy "public insert order_items"  on order_items    for insert with check (true);
create policy "public insert call requests" on call_requests for insert with check (true);
create policy "staff all categories"       on categories     for all using (auth.role() = 'authenticated');
create policy "staff all menu items"       on menu_items     for all using (auth.role() = 'authenticated');
create policy "staff all orders"           on orders         for all using (auth.role() = 'authenticated');
create policy "staff all order_items"      on order_items    for all using (auth.role() = 'authenticated');
create policy "staff all call requests"    on call_requests  for all using (auth.role() = 'authenticated');

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger trg_menu_updated
  before update on menu_items
  for each row execute function set_updated_at();

create trigger trg_orders_updated
  before update on orders
  for each row execute function set_updated_at();