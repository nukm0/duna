create table if not exists public.duna_settings (
 id text primary key,
 version integer not null default 1 check (version > 0),
 data jsonb not null,
 updated_at timestamptz not null default now()
);
create table if not exists public.duna_orders (
 id uuid primary key default gen_random_uuid(),
 request_key uuid not null unique,
 created_at timestamptz not null default now(),
 data jsonb not null
);
create index if not exists duna_orders_created_idx on public.duna_orders (created_at desc);
create table if not exists public.duna_admins (
 id uuid primary key references auth.users(id) on delete cascade,
 email text not null unique
);
alter table public.duna_settings enable row level security;
alter table public.duna_orders enable row level security;
alter table public.duna_admins enable row level security;
revoke all on public.duna_settings, public.duna_orders, public.duna_admins from anon, authenticated, public;
grant all on public.duna_settings, public.duna_orders, public.duna_admins to service_role;
