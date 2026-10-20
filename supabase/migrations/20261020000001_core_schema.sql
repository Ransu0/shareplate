-- SharePlate core schema (plan §7)
-- UUID keys, foreign keys, CHECK constraints, indexes. Timestamps are timestamptz (UTC).

-- ---------- Enumerations ----------
create type public.organization_type as enum ('donor', 'recipient', 'both');
create type public.verification_status as enum ('unverified', 'pending', 'verified', 'rejected', 'suspended');
create type public.membership_role as enum ('owner', 'manager', 'coordinator');
create type public.membership_status as enum ('active', 'invited', 'removed');
create type public.application_status as enum ('pending', 'approved', 'rejected');
create type public.donation_status as enum (
  'DRAFT', 'PUBLISHED', 'PARTIALLY_RESERVED', 'RESERVED', 'CONFIRMED',
  'PARTIALLY_PICKED_UP', 'PICKED_UP', 'DISTRIBUTION_RECORDED', 'COMPLETED',
  'CANCELLED', 'EXPIRED', 'FLAGGED_FOR_REVIEW'
);
create type public.claim_status as enum (
  'PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED',
  'PARTIALLY_PICKED_UP', 'PICKED_UP', 'PICKUP_FAILED', 'DISTRIBUTED'
);
create type public.quantity_unit as enum ('kg', 'servings', 'packs', 'liters', 'pieces');
create type public.food_category as enum ('prepared-meals', 'bakery', 'produce', 'dairy', 'packaged', 'beverages');
create type public.storage_requirement as enum ('room-temp', 'chilled', 'frozen', 'hot-holding');
create type public.report_reason as enum ('unsafe-food', 'suspicious-listing', 'dispute', 'no-show');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

-- ---------- Identity ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  phone text check (phone is null or char_length(phone) <= 30),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  created_at timestamptz not null default now()
);

-- Platform administrators are assigned only through trusted SQL, never by clients.
create table public.platform_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by text not null default current_user
);

-- ---------- Organizations ----------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  organization_type public.organization_type not null,
  verification_status public.verification_status not null default 'pending',
  city text not null check (char_length(city) between 2 and 80),
  barangay text not null check (char_length(barangay) between 1 and 80),
  about text not null default '' check (char_length(about) <= 600),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Private contact details, kept apart from the public organization profile.
create table public.organization_contacts (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  address_line text not null default '' check (char_length(address_line) <= 300),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  contact_phone text not null default '' check (char_length(contact_phone) <= 30),
  updated_at timestamptz not null default now()
);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.membership_role not null,
  membership_status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table public.verification_applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  submitted_by uuid references public.profiles (id) on delete set null,
  status public.application_status not null default 'pending',
  document_paths text[] not null default '{}',
  reviewer_id uuid references public.profiles (id) on delete set null,
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 1000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint rejection_needs_reason check (status <> 'rejected' or coalesce(char_length(trim(decision_reason)), 0) > 0),
  constraint decided_has_reviewer check (status = 'pending' or (reviewer_id is not null and reviewed_at is not null))
);

-- ---------- Donations ----------
create table public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_organization_id uuid not null references public.organizations (id) on delete restrict,
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  category public.food_category not null,
  quantity_total numeric(12, 2) not null check (quantity_total > 0),
  unit public.quantity_unit not null,
  prepared_at timestamptz,
  pickup_window_start timestamptz not null,
  pickup_deadline timestamptz not null,
  storage_requirements public.storage_requirement not null,
  allergens text[] not null default '{}',
  pickup_area text not null check (char_length(pickup_area) between 2 and 160),
  status public.donation_status not null default 'DRAFT',
  status_before_hold public.donation_status,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint deadline_after_window check (pickup_deadline > pickup_window_start),
  constraint prepared_before_deadline check (prepared_at is null or prepared_at <= pickup_deadline)
);

-- Exact address and contact person: visible only to the donor, admins and confirmed recipients.
create table public.donation_private (
  donation_id uuid primary key references public.donations (id) on delete cascade,
  pickup_address text not null default '' check (char_length(pickup_address) <= 300),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  contact_phone text not null default '' check (char_length(contact_phone) <= 30),
  handling_notes text not null default '' check (char_length(handling_notes) <= 1000)
);

create table public.donation_images (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations (id) on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 400),
  sort_order smallint not null default 0 check (sort_order between 0 and 20),
  created_at timestamptz not null default now(),
  unique (donation_id, storage_path)
);

-- ---------- Claims, pickups, distributions ----------
create table public.claims (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations (id) on delete restrict,
  recipient_organization_id uuid not null references public.organizations (id) on delete restrict,
  requested_quantity numeric(12, 2) not null check (requested_quantity > 0),
  approved_quantity numeric(12, 2) check (approved_quantity is null or approved_quantity > 0),
  status public.claim_status not null default 'PENDING',
  note text not null default '' check (char_length(note) <= 500),
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 500),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  requested_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint approved_within_requested check (approved_quantity is null or approved_quantity <= requested_quantity),
  constraint confirmed_has_approved check (status not in ('CONFIRMED', 'PICKED_UP', 'PARTIALLY_PICKED_UP', 'DISTRIBUTED') or approved_quantity is not null),
  unique (recipient_organization_id, idempotency_key)
);
-- One open claim per recipient organization per listing.
create unique index claims_one_open_per_org on public.claims (donation_id, recipient_organization_id)
  where status in ('PENDING', 'CONFIRMED');

create table public.pickup_records (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null unique references public.claims (id) on delete restrict,
  actual_pickup_at timestamptz not null default now(),
  quantity_picked_up numeric(12, 2) not null check (quantity_picked_up > 0),
  confirmed_by uuid references public.profiles (id) on delete set null,
  handover_notes text not null default '' check (char_length(handover_notes) <= 1000),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  created_at timestamptz not null default now()
);

create table public.distribution_records (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete restrict,
  quantity_distributed numeric(12, 2) not null check (quantity_distributed > 0),
  distributed_at timestamptz not null default now(),
  recorded_by uuid references public.profiles (id) on delete set null,
  recipient_count integer check (recipient_count is null or recipient_count between 0 and 100000),
  notes text not null default '' check (char_length(notes) <= 1000),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  created_at timestamptz not null default now(),
  unique (claim_id, idempotency_key)
);

-- ---------- Notifications, audit, AI, moderation ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  event_type text not null check (event_type in (
    'claim_requested', 'claim_confirmed', 'claim_rejected', 'claim_cancelled', 'pickup_reminder',
    'pickup_confirmed', 'pickup_failed', 'distribution_recorded', 'listing_expiring', 'listing_expired',
    'verification_decision', 'moderation'
  )),
  title text not null check (char_length(title) <= 160),
  body text not null default '' check (char_length(body) <= 600),
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  delivery_status text not null default 'pending' check (delivery_status in ('pending', 'sent', 'failed', 'skipped')),
  created_at timestamptz not null default now(),
  constraint has_target check (user_id is not null or organization_id is not null)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) <= 80),
  entity_type text not null check (char_length(entity_type) <= 40),
  entity_id uuid,
  safe_change_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid references public.profiles (id) on delete set null,
  related_entity_type text check (related_entity_type is null or char_length(related_entity_type) <= 40),
  related_entity_id uuid,
  task_type text not null check (task_type in ('listing_description', 'donation_summary', 'category_suggestion')),
  provider_model text not null check (char_length(provider_model) <= 80),
  status text not null check (status in ('succeeded', 'failed', 'rejected_invalid', 'rate_limited')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations (id) on delete cascade,
  reported_by_user uuid references public.profiles (id) on delete set null,
  reported_by_org uuid references public.organizations (id) on delete set null,
  reason public.report_reason not null,
  details text not null check (char_length(details) between 5 and 1000),
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolution text check (resolution is null or char_length(resolution) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ---------- Indexes for common filters (plan §7) ----------
create index donations_status_deadline_idx on public.donations (status, pickup_deadline);
create index donations_category_idx on public.donations (category);
create index donations_donor_idx on public.donations (donor_organization_id, status);
create index claims_donation_status_idx on public.claims (donation_id, status);
create index claims_recipient_status_idx on public.claims (recipient_organization_id, status);
create index memberships_user_idx on public.organization_memberships (user_id) where membership_status = 'active';
create index verification_pending_idx on public.verification_applications (status, submitted_at);
create index distribution_claim_idx on public.distribution_records (claim_id);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_org_idx on public.notifications (organization_id, created_at desc);
create index audit_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_created_idx on public.audit_logs (created_at desc);
create index reports_status_idx on public.moderation_reports (status, created_at);
create index donation_images_donation_idx on public.donation_images (donation_id, sort_order);
-- FK indexes flagged by the performance advisor
create index organizations_created_by_idx on public.organizations (created_by);
create index verification_org_idx on public.verification_applications (organization_id);
create index verification_submitted_by_idx on public.verification_applications (submitted_by);
create index verification_reviewer_idx on public.verification_applications (reviewer_id);
create index donations_created_by_idx on public.donations (created_by);
create index claims_requested_by_idx on public.claims (requested_by);
create index pickup_confirmed_by_idx on public.pickup_records (confirmed_by);
create index distribution_recorded_by_idx on public.distribution_records (recorded_by);
create index audit_actor_idx on public.audit_logs (actor_user_id);
create index ai_requested_by_idx on public.ai_generations (requested_by);
create index reports_donation_idx on public.moderation_reports (donation_id);
create index reports_user_idx on public.moderation_reports (reported_by_user);
create index reports_org_idx on public.moderation_reports (reported_by_org);
create index reports_resolved_by_idx on public.moderation_reports (resolved_by);

-- ---------- updated_at maintenance ----------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger organizations_touch before update on public.organizations
  for each row execute function public.touch_updated_at();
create trigger donations_touch before update on public.donations
  for each row execute function public.touch_updated_at();
create trigger claims_touch before update on public.claims
  for each row execute function public.touch_updated_at();
create trigger org_contacts_touch before update on public.organization_contacts
  for each row execute function public.touch_updated_at();

-- ---------- Audit log is append-only ----------
create or replace function public.forbid_audit_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$;

create trigger audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function public.forbid_audit_change();

-- ---------- Profile row for every new auth user ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'Member'), 120)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
