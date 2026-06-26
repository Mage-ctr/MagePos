-- ==============================================================================
-- SCRIPT COMPLETO NEXUS POS - VERSIÓN UNIFICADA Y CORREGIDA (Mayo 2026)
-- ==============================================================================

-- 1. LIMPIEZA PREVIA (Descomenta solo si quieres borrar todo)
-- drop table if exists public.cash_movements cascade;
-- drop table if exists public.sales cascade;
-- drop table if exists public.shifts cascade;
-- drop table if exists public.promotions cascade;
-- drop table if exists public.products cascade;
-- drop table if exists public.profiles cascade;
-- drop table if exists public.app_settings cascade;
-- drop type if exists public.app_role;

-- ==============================================================================
-- 2. EXTENSIONES Y TIPOS
-- ==============================================================================

create extension if not exists "uuid-ossp";

do $$ 
begin
    create type public.app_role as enum ('admin', 'cashier');
exception 
    when duplicate_object then null;
end $$;

-- ==============================================================================
-- 3. TABLAS
-- ==============================================================================

-- A. PERFILES
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text,
  name text,
  role public.app_role default 'cashier',
  created_at timestamptz default now()
);

-- B. PRODUCTOS
create table if not exists public.products (
  id text primary key,
  barcode text,
  name text not null,
  price numeric default 0,
  cost numeric default 0,
  wholesale_price numeric default 0,
  stock numeric default 0,
  min_stock numeric default 0,
  unit text default 'u',
  tax_rate numeric default 0,
  is_weighable boolean default false,
  is_sellable boolean default true,
  category text,
  type text default 'single' check (type in ('single', 'combo', 'insumo', 'composite')),
  combo_items jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- C. PROMOCIONES
create table if not exists public.promotions (
  id text primary key,
  name text not null,
  type text check (type in ('percentage', 'fixed')),
  value numeric not null,
  target_type text check (target_type in ('category', 'product')),
  target_ids text[] default array[]::text[],
  is_active boolean default true,
  created_at timestamptz default now()
);

-- D. VENTAS
create table if not exists public.sales (
  id text primary key,
  daily_id integer,
  user_id uuid references public.profiles(id),
  user_name text,
  timestamp bigint,
  items jsonb not null,
  subtotal numeric,
  tax_total numeric,
  discount_total numeric,
  total numeric,
  "change" numeric default 0,
  payment_details jsonb,
  transaction_codes jsonb default '{}'::jsonb,
  is_wholesale boolean default false,
  status text default 'completed',
  created_at timestamptz default now()
);

-- E. TURNOS
create table if not exists public.shifts (
  id text primary key,
  user_id uuid references public.profiles(id),
  user_name text,
  start_time bigint,
  end_time bigint,
  initial_base numeric default 0,
  expected_final_cash numeric default 0,
  actual_final_cash numeric default 0,
  next_shift_base numeric default 0,
  withdrawn_amount numeric default 0,
  difference numeric default 0,
  total_sales numeric default 0,
  total_cash_in numeric default 0,
  total_cash_out numeric default 0,
  status text check (status in ('open', 'closed')),
  is_edited boolean default false,
  edited_by text,
  edited_at bigint,
  original_data jsonb,
  created_at timestamptz default now()
);

-- F. MOVIMIENTOS DE CAJA
create table if not exists public.cash_movements (
  id text primary key,
  shift_id text references public.shifts(id),
  user_id uuid references public.profiles(id),
  type text check (type in ('in', 'out')),
  amount numeric not null,
  reason text,
  payment_method text default 'Efectivo',
  timestamp bigint,
  created_at timestamptz default now()
);

-- G. CONFIGURACIÓN
create table if not exists public.app_settings (
  id text primary key,
  store_name text default 'Mi Supermercado',
  address text,
  phone text,
  tax_rate numeric default 0.19,
  enable_tax boolean default true,
  currency_symbol text default '$',
  wholesale_password text default '1234',
  refund_password text default 'admin',
  allow_cashier_inventory boolean default false,
  allow_manual_price_edit boolean default false,
  logo_url text,
  printer_config jsonb default '{"autoPrint": true, "silentPrint": true}'::jsonb,
  receipt_config jsonb default '{"showName": true, "showAddress": true, "showPhone": true, "footerMessage": "GRACIAS POR SU VISITA"}'::jsonb,
  updated_at timestamptz default now()
);

-- H. CLIENTES DE SOFTWARE
create table if not exists public.software_clients (
  id uuid default uuid_generate_v4() primary key,
  company_name text not null,
  owner_name text not null,
  whatsapp text not null,
  start_date date not null,
  payment_type text check (payment_type in ('monthly', 'annual', 'lifetime')),
  fee_amount numeric not null default 0,
  payment_day integer,
  db_annual_fee numeric default 0,
  status text default 'active' check (status in ('active', 'inactive')),
  logo_url text,
  created_at timestamptz default now()
);

create table if not exists public.software_payments (
  id uuid default uuid_generate_v4() primary key,
  client_id uuid references public.software_clients(id) on delete cascade,
  amount numeric not null,
  payment_date date not null default current_date,
  period_paid date,
  notes text,
  created_at timestamptz default now()
);

insert into public.app_settings (id, store_name)
values ('config', 'NexusPOS Market')
on conflict (id) do nothing;

-- ==============================================================================
-- 4. ÍNDICES
-- ==============================================================================

create index if not exists idx_products_barcode on public.products (barcode);
create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_name on public.products using gin (to_tsvector('spanish', name));
create index if not exists idx_products_is_sellable on public.products (is_sellable);
create index if not exists idx_products_type on public.products (type);

create index if not exists idx_sales_user_id on public.sales (user_id);
create index if not exists idx_sales_created_at on public.sales (created_at);
create index if not exists idx_sales_daily_id on public.sales (daily_id);
create index if not exists idx_sales_status on public.sales (status);

create index if not exists idx_shifts_user_id on public.shifts (user_id);
create index if not exists idx_shifts_status on public.shifts (status);
create index if not exists idx_shifts_start_time on public.shifts (start_time);

create index if not exists idx_cash_movements_shift_id on public.cash_movements (shift_id);
create index if not exists idx_cash_movements_user_id on public.cash_movements (user_id);
create index if not exists idx_cash_movements_timestamp on public.cash_movements (timestamp);

create index if not exists idx_promotions_is_active on public.promotions (is_active);

create index if not exists idx_software_clients_company on public.software_clients(company_name);
create index if not exists idx_software_payments_client on public.software_payments(client_id);

create unique index if not exists idx_one_open_shift_per_user 
on public.shifts (user_id) where (status = 'open');

-- ==============================================================================
-- 5. RLS (Políticas - Corregido)
-- ==============================================================================

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.promotions enable row level security;
alter table public.sales enable row level security;
alter table public.shifts enable row level security;
alter table public.cash_movements enable row level security;
alter table public.app_settings enable row level security;
alter table public.software_clients enable row level security;
alter table public.software_payments enable row level security;

-- Crear políticas de forma segura
do $$
begin
    -- Profiles
    drop policy if exists "Profiles: Ver todos" on public.profiles;
    create policy "Profiles: Ver todos" on public.profiles 
        for select using (auth.role() = 'authenticated');

    drop policy if exists "Profiles: Editar propio" on public.profiles;
    create policy "Profiles: Editar propio" on public.profiles 
        for update using (auth.uid() = id);

    -- Tablas restantes (acceso total para autenticados)
    drop policy if exists "Todo acceso autenticado" on public.products;
    create policy "Todo acceso autenticado" on public.products 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.promotions;
    create policy "Todo acceso autenticado" on public.promotions 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.sales;
    create policy "Todo acceso autenticado" on public.sales 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.shifts;
    create policy "Todo acceso autenticado" on public.shifts 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.cash_movements;
    create policy "Todo acceso autenticado" on public.cash_movements 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.app_settings;
    create policy "Todo acceso autenticado" on public.app_settings 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.software_clients;
    create policy "Todo acceso autenticado" on public.software_clients 
        for all using (auth.role() = 'authenticated');

    drop policy if exists "Todo acceso autenticado" on public.software_payments;
    create policy "Todo acceso autenticado" on public.software_payments 
        for all using (auth.role() = 'authenticated');
end $$;

-- ==============================================================================
-- 6. FUNCIONES Y TRIGGERS
-- ==============================================================================

-- Crear perfil automático
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, name, role)
  values (
    new.id, 
    new.email, 
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'cashier'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Consecutivo diario Colombia
create or replace function public.set_daily_id()
returns trigger as $$
declare
    today_colombia date;
    next_id int;
begin
    today_colombia := (now() at time zone 'America/Bogota')::date;

    select coalesce(max(daily_id), 0) + 1 into next_id
    from public.sales
    where (created_at at time zone 'America/Bogota')::date = today_colombia;

    new.daily_id := next_id;
    return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_sale_created_daily_id on public.sales;
create trigger on_sale_created_daily_id
  before insert on public.sales
  for each row execute procedure public.set_daily_id();

-- ==============================================================================
-- 7. STORAGE (Logos)
-- ==============================================================================

insert into storage.buckets (id, name, public) 
values ('logos', 'logos', true) 
on conflict (id) do nothing;

drop policy if exists "Logos Publicos Ver" on storage.objects;
create policy "Logos Publicos Ver" on storage.objects 
  for select using (bucket_id = 'logos');

drop policy if exists "Logos Subir Auth" on storage.objects;
create policy "Logos Subir Auth" on storage.objects 
  for insert with check (bucket_id = 'logos' and auth.role() = 'authenticated');

drop policy if exists "Logos Editar Auth" on storage.objects;
create policy "Logos Editar Auth" on storage.objects 
  for update with check (bucket_id = 'logos' and auth.role() = 'authenticated');

-- ==============================================================================
-- COMENTARIOS
-- ==============================================================================

comment on column public.products.is_sellable is 'Determina si el producto aparece en la lista de ventas del POS';
comment on column public.products.type is 'Tipos: single, combo, insumo, composite';
comment on column public.sales."change" is 'Valor de los vueltos entregados al cliente';
comment on column public.cash_movements.payment_method is 'Método de pago (Efectivo, Nequi, etc.)';