alter table if exists public.client_post
  add column if not exists scheduled_at timestamptz;

alter table if exists public.shipper_post
  add column if not exists scheduled_at timestamptz;
