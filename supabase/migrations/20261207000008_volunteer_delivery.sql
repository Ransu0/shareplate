-- Individual volunteer accounts and optional delivery tasks for confirmed claims.
-- Volunteers never receive organization-member privileges and cannot mutate the
-- official claim, pickup, or distribution records.

create table public.volunteer_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  city text not null check (char_length(city) between 2 and 80),
  barangay text not null default '' check (char_length(barangay) <= 80),
  availability text not null default '' check (char_length(availability) <= 300),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.delivery_tasks (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null unique references public.claims (id) on delete restrict,
  volunteer_id uuid references public.volunteer_profiles (user_id) on delete set null,
  status text not null default 'AVAILABLE'
    check (status in ('AVAILABLE', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'CANCELLED')),
  accepted_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  volunteer_notes text not null default '' check (char_length(volunteer_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_assignment_required check (status in ('AVAILABLE', 'CANCELLED') or volunteer_id is not null)
);

create index delivery_tasks_volunteer_idx on public.delivery_tasks (volunteer_id, status);
create index delivery_tasks_status_idx on public.delivery_tasks (status, created_at);

alter table public.volunteer_profiles enable row level security;
alter table public.delivery_tasks enable row level security;

-- No direct table access is granted. These narrow functions are the complete
-- volunteer API, which prevents volunteers from bypassing lifecycle checks.
revoke all on public.volunteer_profiles, public.delivery_tasks from anon, authenticated;

create or replace function public.register_volunteer(
  p_city text,
  p_barangay text default '',
  p_availability text default ''
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_user uuid := public._require_active_user();
begin
  if char_length(trim(p_city)) not between 2 and 80
     or char_length(trim(coalesce(p_barangay, ''))) > 80
     or char_length(trim(coalesce(p_availability, ''))) > 300 then
    raise exception 'invalid_volunteer_profile';
  end if;

  insert into public.volunteer_profiles (user_id, city, barangay, availability)
  values (v_user, trim(p_city), trim(coalesce(p_barangay, '')), trim(coalesce(p_availability, '')))
  on conflict (user_id) do update set
    city = excluded.city,
    barangay = excluded.barangay,
    availability = excluded.availability,
    is_active = true,
    updated_at = now();

  perform public._audit('volunteer.profile_upsert', 'profile', v_user, '{}'::jsonb);
end;
$$;

create or replace function public.is_volunteer()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.volunteer_profiles
    where user_id = auth.uid() and is_active
  );
$$;

create or replace function public.get_delivery_tasks(p_task uuid default null)
returns table (
  task_id uuid,
  claim_id uuid,
  status text,
  title text,
  quantity numeric,
  unit public.quantity_unit,
  pickup_area text,
  pickup_window_start timestamptz,
  pickup_deadline timestamptz,
  donor_name text,
  recipient_name text,
  volunteer_id uuid,
  pickup_address text,
  pickup_contact text,
  pickup_phone text,
  delivery_address text,
  delivery_contact text,
  delivery_phone text,
  volunteer_notes text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v_user uuid := public._require_active_user();
begin
  if not exists (select 1 from public.volunteer_profiles where user_id = v_user and is_active) then
    raise exception 'not_authorized';
  end if;

  return query
  select
    dt.id,
    cl.id,
    dt.status,
    dn.title,
    coalesce(cl.approved_quantity, cl.requested_quantity),
    dn.unit,
    dn.pickup_area,
    dn.pickup_window_start,
    dn.pickup_deadline,
    donor.name,
    recipient.name,
    dt.volunteer_id,
    case when dt.volunteer_id = v_user and dt.status <> 'AVAILABLE' then dp.pickup_address end,
    case when dt.volunteer_id = v_user and dt.status <> 'AVAILABLE' then dp.contact_name end,
    case when dt.volunteer_id = v_user and dt.status <> 'AVAILABLE' then dp.contact_phone end,
    case when dt.volunteer_id = v_user and dt.status <> 'AVAILABLE' then rc.address_line end,
    case when dt.volunteer_id = v_user and dt.status <> 'AVAILABLE' then rc.contact_name end,
    case when dt.volunteer_id = v_user and dt.status <> 'AVAILABLE' then rc.contact_phone end,
    dt.volunteer_notes
  from public.delivery_tasks dt
  join public.claims cl on cl.id = dt.claim_id
  join public.donations dn on dn.id = cl.donation_id
  join public.organizations donor on donor.id = dn.donor_organization_id
  join public.organizations recipient on recipient.id = cl.recipient_organization_id
  left join public.donation_private dp on dp.donation_id = dn.id
  left join public.organization_contacts rc on rc.organization_id = recipient.id
  where (p_task is null or dt.id = p_task)
    and (dt.status = 'AVAILABLE' or dt.volunteer_id = v_user)
  order by case when dt.volunteer_id = v_user then 0 else 1 end, dn.pickup_deadline;
end;
$$;

create or replace function public.accept_delivery_task(p_task uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public._require_active_user();
  v_changed integer;
begin
  if not exists (select 1 from public.volunteer_profiles where user_id = v_user and is_active) then
    raise exception 'not_authorized';
  end if;

  update public.delivery_tasks
  set volunteer_id = v_user, status = 'ACCEPTED', accepted_at = now(), updated_at = now()
  where id = p_task and status = 'AVAILABLE' and volunteer_id is null;
  get diagnostics v_changed = row_count;
  if v_changed <> 1 then raise exception 'task_unavailable'; end if;

  perform public._audit('delivery.accept', 'delivery_task', p_task, '{}'::jsonb);
end;
$$;

create or replace function public.update_delivery_task(p_task uuid, p_status text, p_notes text default '')
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public._require_active_user();
  v_current text;
begin
  if p_status not in ('PICKED_UP', 'DELIVERED') or char_length(coalesce(p_notes, '')) > 1000 then
    raise exception 'invalid_delivery_update';
  end if;

  select status into v_current
  from public.delivery_tasks
  where id = p_task and volunteer_id = v_user
  for update;

  if v_current is null
     or (p_status = 'PICKED_UP' and v_current <> 'ACCEPTED')
     or (p_status = 'DELIVERED' and v_current <> 'PICKED_UP') then
    raise exception 'invalid_delivery_transition';
  end if;

  update public.delivery_tasks set
    status = p_status,
    volunteer_notes = trim(coalesce(p_notes, '')),
    picked_up_at = case when p_status = 'PICKED_UP' then now() else picked_up_at end,
    delivered_at = case when p_status = 'DELIVERED' then now() else delivered_at end,
    updated_at = now()
  where id = p_task;

  perform public._audit('delivery.' || lower(p_status), 'delivery_task', p_task, '{}'::jsonb);
end;
$$;

create or replace function public.sync_delivery_task_for_claim()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'CONFIRMED' and old.status is distinct from new.status then
    insert into public.delivery_tasks (claim_id) values (new.id)
    on conflict (claim_id) do nothing;
  elsif new.status in ('REJECTED', 'CANCELLED', 'PICKUP_FAILED') then
    update public.delivery_tasks set status = 'CANCELLED', updated_at = now()
    where claim_id = new.id and status <> 'DELIVERED';
  elsif new.status in ('PARTIALLY_PICKED_UP', 'PICKED_UP') then
    update public.delivery_tasks set status = 'CANCELLED', updated_at = now()
    where claim_id = new.id and status = 'AVAILABLE';
  end if;
  return new;
end;
$$;

create trigger claims_sync_delivery_task
after update of status on public.claims
for each row execute function public.sync_delivery_task_for_claim();

insert into public.delivery_tasks (claim_id)
select id from public.claims where status = 'CONFIRMED'
on conflict (claim_id) do nothing;

revoke execute on function public.register_volunteer(text, text, text), public.is_volunteer(),
  public.get_delivery_tasks(uuid), public.accept_delivery_task(uuid), public.update_delivery_task(uuid, text, text)
  from public, anon;
grant execute on function public.register_volunteer(text, text, text), public.is_volunteer(),
  public.get_delivery_tasks(uuid), public.accept_delivery_task(uuid), public.update_delivery_task(uuid, text, text)
  to authenticated;

revoke execute on function public.sync_delivery_task_for_claim() from public, anon, authenticated;
