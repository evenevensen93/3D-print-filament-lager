-- Spole v3. Run once in Supabase SQL Editor.
create table if not exists public.filament_products (
 id uuid primary key default gen_random_uuid(),
 barcode text unique not null check (length(barcode) between 1 and 80),
 brand text not null check (length(brand) between 1 and 80),
 material text not null check (length(material) between 1 and 40),
 color_name text not null check (length(color_name) between 1 and 80),
 color_hex text not null default '#6366f1' check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
 standard_weight integer not null default 1000 check (standard_weight between 1 and 100000),
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.user_spools (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 product_id uuid not null references public.filament_products(id),
 total_weight integer not null check (total_weight between 1 and 100000),
 remaining_weight integer not null check (remaining_weight >= 0 and remaining_weight <= total_weight),
 location text not null default '' check (length(location) <= 100),
 notes text not null default '' check (length(notes) <= 1000),
 purchased_on date,
 created_at timestamptz not null default now()
);
create index if not exists user_spools_user_idx on public.user_spools(user_id);
create index if not exists user_spools_product_idx on public.user_spools(product_id);
alter table public.filament_products enable row level security;
alter table public.user_spools enable row level security;
-- Anyone logged in may look up product barcodes. Product rows are immutable to normal users.
create policy "Authenticated users can read products" on public.filament_products for select to authenticated using (true);
create policy "Authenticated users can contribute products" on public.filament_products for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Users read own spools" on public.user_spools for select to authenticated using (user_id = (select auth.uid()));
create policy "Users add own spools" on public.user_spools for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update own spools" on public.user_spools for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users delete own spools" on public.user_spools for delete to authenticated using (user_id = (select auth.uid()));
-- Public profile table deliberately omitted: Supabase Auth stores accounts privately.
