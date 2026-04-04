-- Migration: replace enterprise registration number with address + optional website
-- Safe to run after the previous schema version.

alter table public.users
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

alter table public.users drop constraint if exists users_enterprise_fields_check;

alter table public.users
  add constraint users_enterprise_fields_check
  check (
    account_type = 'individual'
    or (
      company_name is not null
      and company_address is not null
    )
  );
