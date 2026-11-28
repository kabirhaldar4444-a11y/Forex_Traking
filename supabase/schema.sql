-- ForexShipping Supabase Schema & Row Level Security
-- Run this entire script in your Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto;

create sequence if not exists public.frxs_tracking_seq
  start with 1
  increment by 10
  minvalue 1;

create or replace function public.generate_frxs_tracking_id()
returns text
language plpgsql
as $$
declare
  v_max_existing bigint;
  v_seq_val bigint;
begin
  select max(substring(tracking_id from '^FRXS-6306B9(\d+)$')::bigint)
    into v_max_existing
  from public.orders
  where tracking_id ~ '^FRXS-6306B9\d+$';

  if v_max_existing is not null then
    perform setval('public.frxs_tracking_seq', greatest(v_max_existing, 1), true);
  end if;

  v_seq_val := nextval('public.frxs_tracking_seq');
  return 'FRXS-6306B9' || lpad(v_seq_val::text, 4, '0');
end;
$$;

-- 1. Orders table matching the ForexShipping frontend schema
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tracking_id text unique not null default public.generate_frxs_tracking_id(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null default '',
  customer_address text not null,
  customer_state text not null,
  product_name text not null,
  quantity integer not null default 1 check (quantity >= 1),
  company_name text not null default 'PMIUSA',
  company_address text not null default 'Miami, FL 9095 SW 87th Avenue, Suite 777 Miami, Florida 33176',
  current_status text not null default 'pickup_scheduled',
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders
  alter column tracking_id set default public.generate_frxs_tracking_id();

create index if not exists idx_orders_tracking_id_upper
  on public.orders (upper(tracking_id));

-- 2. Trigger to keep updated_at current and ensure initial status_history entry
create or replace function public.handle_order_defaults()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and (new.status_history is null or jsonb_array_length(new.status_history) = 0) then
    new.status_history := jsonb_build_array(
      jsonb_build_object(
        'status', new.current_status,
        'note', 'Order created and pickup scheduled',
        'timestamp', now()
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_defaults on public.orders;
create trigger trg_orders_defaults
  before insert or update on public.orders
  for each row
  execute function public.handle_order_defaults();

-- 3. Row Level Security (only authenticated admins can read/write orders directly)
alter table public.orders enable row level security;

drop policy if exists "Authenticated admins can manage all orders" on public.orders;
create policy "Authenticated admins can manage all orders"
  on public.orders
  for all
  to authenticated
  using (true)
  with check (true);

-- 4. Public-safe tracking RPC (allows anon lookup ONLY by exact tracking_id)
create or replace function public.track_order(p_tracking_id text)
returns setof public.orders
language sql
security definer
set search_path = public
as $$
  select *
  from public.orders
  where upper(tracking_id) = upper(trim(p_tracking_id))
  limit 1;
$$;

revoke all on function public.track_order(text) from public;
grant execute on function public.track_order(text) to anon, authenticated;

-- 5. Atomic status update RPC for authenticated admins
create or replace function public.update_order_status(
  p_tracking_id text,
  p_status text,
  p_note text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_entry jsonb;
begin
  if auth.role() <> 'authenticated' then
    raise exception 'Unauthorized';
  end if;

  v_entry := jsonb_build_object(
    'status', p_status,
    'note', coalesce(nullif(trim(p_note), ''), ''),
    'timestamp', now()
  );

  update public.orders
  set
    current_status = p_status,
    status_history = coalesce(status_history, '[]'::jsonb) || jsonb_build_array(v_entry),
    updated_at = now()
  where upper(tracking_id) = upper(trim(p_tracking_id))
  returning * into v_order;

  if not found then
    raise exception 'Order not found';
  end if;

  return v_order;
end;
$$;

revoke all on function public.update_order_status(text, text, text) from public;
grant execute on function public.update_order_status(text, text, text) to authenticated;
