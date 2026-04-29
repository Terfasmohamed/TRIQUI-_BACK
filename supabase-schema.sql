-- TriQI+ backend schema for Supabase
-- Run this file once in Supabase SQL Editor.

create table if not exists public.users (
  id bigserial primary key,
  account_type varchar(20) not null default 'individual',
  first_name varchar(100) not null,
  last_name varchar(100) not null,
  company_name varchar(255),
  company_address text,
  company_website varchar(255),
  profile_picture_url text,
  operating_city varchar(120),
  delivery_focus varchar(120),
  vehicle_type varchar(80),
  company_size varchar(80),
  average_daily_orders integer,
  notifications_enabled boolean not null default true,
  onboarding_completed boolean not null default false,
  onboarding_completed_at timestamptz,
  date_of_birth date,
  email varchar(255) unique,
  phone varchar(20) unique not null,
  password varchar(255) not null,
  role varchar(50) not null default 'user',
  otp_code varchar(6),
  otp_expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.users
  add column if not exists account_type varchar(20) not null default 'individual',
  add column if not exists company_name varchar(255),
  add column if not exists company_address text,
  add column if not exists company_website varchar(255),
  add column if not exists profile_picture_url text,
  add column if not exists operating_city varchar(120),
  add column if not exists delivery_focus varchar(120),
  add column if not exists vehicle_type varchar(80),
  add column if not exists company_size varchar(80),
  add column if not exists average_daily_orders integer,
  add column if not exists notifications_enabled boolean not null default true,
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz;

drop index if exists users_company_registration_number_unique;
alter table public.users drop column if exists company_registration_number;

alter table public.users drop constraint if exists users_account_type_check;
alter table public.users drop constraint if exists users_enterprise_fields_check;

alter table public.users
  add constraint users_account_type_check
  check (account_type in ('individual', 'enterprise'));

alter table public.users
  add constraint users_enterprise_fields_check
  check (
    account_type = 'individual'
    or (
      company_name is not null
      and company_address is not null
    )
  );

alter table public.users enable row level security;

-- Service role keeps backend access, while anon/authenticated are blocked by RLS.
revoke all on table public.users from anon, authenticated;
grant all on table public.users to service_role;

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'S'
      and c.relname = 'users_id_seq'
      and n.nspname = 'public'
  ) then
    execute 'revoke all on sequence public.users_id_seq from anon, authenticated';
    execute 'grant usage, select on sequence public.users_id_seq to service_role';
  end if;
end $$;

drop policy if exists users_service_role_only on public.users;

create policy users_service_role_only
on public.users
for all
to service_role
using (true)
with check (true);

-- ============================================================
-- client_post table
-- ============================================================
create table if not exists public.client_post (
  id bigserial primary key,
  "user" bigint references public.users(id) on delete set null,
  image text,
  description text,
  weight numeric,
  volume numeric,
  origin_wilaya varchar(120) not null,
  destination varchar(120) not null,
  phone varchar(30),
  delivery_date date,
  created_at timestamptz not null default now()
);

-- If the table already existed without delivery_date, add it safely:
alter table public.client_post
  add column if not exists delivery_date date;

alter table public.client_post enable row level security;
revoke all on table public.client_post from anon, authenticated;
grant all on table public.client_post to service_role;

drop policy if exists client_post_service_role_only on public.client_post;
create policy client_post_service_role_only
on public.client_post
for all
to service_role
using (true)
with check (true);

-- ============================================================
-- shipper_post table
-- ============================================================
create table if not exists public.shipper_post (
  id bigserial primary key,
  "user" bigint references public.users(id) on delete set null,
  origin_wilaya varchar(120) not null,
  destination varchar(120) not null,
  wilaya_passage varchar(120),
  type varchar(80),
  weight numeric,
  volume numeric,
  phone varchar(30),
  description text,
  image text,
  availability_date date,
  created_at timestamptz not null default now()
);

alter table public.shipper_post enable row level security;
revoke all on table public.shipper_post from anon, authenticated;
grant all on table public.shipper_post to service_role;

drop policy if exists shipper_post_service_role_only on public.shipper_post;
create policy shipper_post_service_role_only
on public.shipper_post
for all
to service_role
using (true)
with check (true);

-- ============================================================
-- users table: missing columns migration
-- ============================================================
alter table public.users
  add column if not exists status text default 'disponible',
  add column if not exists image text;
