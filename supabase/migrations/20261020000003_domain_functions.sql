-- SharePlate domain functions (plan §5, §6, §8, §13)
-- Every sensitive write is a SECURITY DEFINER function that:
--   1. resolves the caller from auth.uid() (never a client-supplied role or org),
--   2. checks membership / admin rights explicitly,
--   3. locks the listing row so availability checks and inserts are atomic,
--   4. honours idempotency keys, writes an audit row and queues notifications.
-- Errors use stable codes in the message (e.g. 'listing_not_open') for the app to map.

alter table public.donations add column if not exists closed_at timestamptz;

-- ---------- Internal helpers (not callable by clients) ----------
create or replace function public._require_active_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using detail = 'Sign in to continue.';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_status = 'active') then
    raise exception 'account_suspended' using detail = 'This account is not active.';
  end if;
  return v_uid;
end;
$$;

create or replace function public._audit(p_action text, p_entity_type text, p_entity_id uuid, p_meta jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, safe_change_metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_meta, '{}'::jsonb));
$$;

create or replace function public._notify_org(p_org uuid, p_event text, p_title text, p_body text, p_payload jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (organization_id, event_type, title, body, payload)
  values (p_org, p_event, left(p_title, 160), left(p_body, 600), coalesce(p_payload, '{}'::jsonb));
$$;

-- Quantity a claim currently holds against its listing.
create or replace function public._claim_holding(p_claim public.claims)
returns numeric
language sql
stable
set search_path = ''
as $$
  select case
    when p_claim.status = 'PENDING' then p_claim.requested_quantity
    when p_claim.status = 'CONFIRMED' then p_claim.approved_quantity
    when p_claim.status in ('PICKED_UP', 'PARTIALLY_PICKED_UP', 'DISTRIBUTED') then
      coalesce((select pr.quantity_picked_up from public.pickup_records pr where pr.claim_id = p_claim.id), 0)
    else 0
  end;
$$;

create or replace function public._donation_holding(p_donation uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(public._claim_holding(c)), 0) from public.claims c where c.donation_id = p_donation;
$$;

-- Derive the listing's lifecycle state from its claims and pickups.
create or replace function public._refresh_donation_status(p_donation uuid)
returns public.donation_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.donations;
  v_pending int; v_confirmed int; v_picked int; v_distributed int;
  v_holding numeric;
  v_accepting boolean;
  v_new public.donation_status;
begin
  select * into d from public.donations where id = p_donation;
  if d.status in ('DRAFT', 'CANCELLED', 'EXPIRED', 'COMPLETED', 'FLAGGED_FOR_REVIEW') then
    return d.status;
  end if;

  select
    count(*) filter (where status = 'PENDING'),
    count(*) filter (where status = 'CONFIRMED'),
    count(*) filter (where status in ('PICKED_UP', 'PARTIALLY_PICKED_UP')),
    count(*) filter (where status = 'DISTRIBUTED')
  into v_pending, v_confirmed, v_picked, v_distributed
  from public.claims where donation_id = p_donation;

  v_holding := public._donation_holding(p_donation);
  v_accepting := d.closed_at is null and d.pickup_deadline > now();

  if v_picked + v_distributed > 0 then
    v_new := case
      when v_pending + v_confirmed > 0 then 'PARTIALLY_PICKED_UP'
      when v_picked > 0 then 'PICKED_UP'
      else 'DISTRIBUTION_RECORDED'
    end;
  elsif v_accepting then
    v_new := case
      when v_holding >= d.quantity_total and v_pending > 0 then 'RESERVED'
      when v_holding >= d.quantity_total then 'CONFIRMED'
      when v_holding > 0 then 'PARTIALLY_RESERVED'
      else 'PUBLISHED'
    end;
  else
    v_new := case
      when v_confirmed > 0 then 'CONFIRMED'
      when v_pending > 0 then 'RESERVED'
      else 'EXPIRED'
    end;
  end if;

  if v_new is distinct from d.status then
    update public.donations set status = v_new where id = p_donation;
  end if;
  return v_new;
end;
$$;

create or replace function public._clean_allergens(p_allergens text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct lower(trim(a))) filter (where trim(a) <> ''), '{}')
  from unnest(coalesce(p_allergens, '{}')) as a
  where char_length(trim(a)) <= 30;
$$;

-- ---------- Organizations & verification ----------
create or replace function public.register_organization(
  p_name text,
  p_type public.organization_type,
  p_city text,
  p_barangay text,
  p_about text default '',
  p_address text default '',
  p_contact_name text default '',
  p_contact_phone text default '',
  p_document_paths text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  v_org uuid;
  v_path text;
begin
  if (select count(*) from public.organization_memberships where user_id = v_uid and role = 'owner') >= 3 then
    raise exception 'too_many_organizations' using detail = 'An account can own up to 3 organizations.';
  end if;
  foreach v_path in array coalesce(p_document_paths, '{}') loop
    if v_path not like v_uid::text || '/%' then
      raise exception 'invalid_document_path' using detail = 'Documents must be uploaded by this account.';
    end if;
  end loop;

  insert into public.organizations (name, organization_type, verification_status, city, barangay, about, created_by)
  values (trim(p_name), p_type, 'pending', trim(p_city), trim(p_barangay), coalesce(trim(p_about), ''), v_uid)
  returning id into v_org;

  insert into public.organization_contacts (organization_id, address_line, contact_name, contact_phone)
  values (v_org, coalesce(trim(p_address), ''), coalesce(trim(p_contact_name), ''), coalesce(trim(p_contact_phone), ''));

  insert into public.organization_memberships (organization_id, user_id, role)
  values (v_org, v_uid, 'owner');

  insert into public.verification_applications (organization_id, submitted_by, document_paths)
  values (v_org, v_uid, coalesce(p_document_paths, '{}'));

  perform public._audit('organization.register', 'organization', v_org, jsonb_build_object('type', p_type));
  return v_org;
end;
$$;

create or replace function public.resubmit_verification(p_org uuid, p_document_paths text[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  v_app uuid;
  v_path text;
begin
  if not public.is_org_member(p_org, array['owner', 'manager']::public.membership_role[]) then
    raise exception 'not_authorized' using detail = 'Only owners and managers can submit verification.';
  end if;
  if (select verification_status from public.organizations where id = p_org) not in ('rejected', 'unverified') then
    raise exception 'verification_not_needed' using detail = 'This organization is already verified or under review.';
  end if;
  foreach v_path in array coalesce(p_document_paths, '{}') loop
    if v_path not like v_uid::text || '/%' then
      raise exception 'invalid_document_path' using detail = 'Documents must be uploaded by this account.';
    end if;
  end loop;
  update public.organizations set verification_status = 'pending' where id = p_org;
  insert into public.verification_applications (organization_id, submitted_by, document_paths)
  values (p_org, v_uid, coalesce(p_document_paths, '{}')) returning id into v_app;
  perform public._audit('verification.resubmit', 'organization', p_org, '{}'::jsonb);
  return v_app;
end;
$$;

create or replace function public.decide_verification(p_application uuid, p_approve boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  a public.verification_applications;
begin
  if not public.is_platform_admin() then
    raise exception 'not_authorized' using detail = 'Only administrators can review verification.';
  end if;
  select * into a from public.verification_applications where id = p_application for update;
  if not found then raise exception 'not_found' using detail = 'Application not found.'; end if;
  if a.status <> 'pending' then
    raise exception 'already_decided' using detail = 'This application was already reviewed.';
  end if;
  if not p_approve and coalesce(char_length(trim(p_reason)), 0) = 0 then
    raise exception 'reason_required' using detail = 'Give a reason when rejecting.';
  end if;

  update public.verification_applications
     set status = case when p_approve then 'approved'::public.application_status else 'rejected'::public.application_status end,
         reviewer_id = v_uid, decision_reason = nullif(trim(p_reason), ''), reviewed_at = now()
   where id = p_application;
  update public.organizations
     set verification_status = case when p_approve then 'verified'::public.verification_status else 'rejected'::public.verification_status end
   where id = a.organization_id;

  perform public._notify_org(a.organization_id, 'verification_decision',
    case when p_approve then 'Organization verified' else 'Verification not approved' end,
    case when p_approve then 'You can now list and request donations.' else coalesce(trim(p_reason), '') end,
    jsonb_build_object('application_id', p_application));
  perform public._audit(case when p_approve then 'verification.approve' else 'verification.reject' end,
    'organization', a.organization_id, jsonb_build_object('application_id', p_application, 'reason', nullif(trim(p_reason), '')));
end;
$$;

create or replace function public.set_organization_suspension(p_org uuid, p_suspend boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := public._require_active_user();
begin
  if not public.is_platform_admin() then
    raise exception 'not_authorized' using detail = 'Only administrators can suspend organizations.';
  end if;
  if coalesce(char_length(trim(p_reason)), 0) = 0 then
    raise exception 'reason_required' using detail = 'Give a reason.';
  end if;
  update public.organizations
     set verification_status = case when p_suspend then 'suspended'::public.verification_status else 'verified'::public.verification_status end
   where id = p_org and verification_status in ('verified', 'suspended');
  if not found then raise exception 'invalid_state' using detail = 'Only verified or suspended organizations can change.'; end if;
  perform public._audit(case when p_suspend then 'organization.suspend' else 'organization.reinstate' end,
    'organization', p_org, jsonb_build_object('reason', trim(p_reason)));
end;
$$;

-- ---------- Donation listings ----------
create or replace function public.create_donation(
  p_org uuid,
  p_title text,
  p_description text,
  p_category public.food_category,
  p_quantity numeric,
  p_unit public.quantity_unit,
  p_prepared_at timestamptz,
  p_window_start timestamptz,
  p_deadline timestamptz,
  p_storage public.storage_requirement,
  p_allergens text[],
  p_pickup_area text,
  p_pickup_address text default '',
  p_contact_name text default '',
  p_contact_phone text default '',
  p_handling_notes text default '',
  p_publish boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  o public.organizations;
  v_id uuid;
begin
  select * into o from public.organizations where id = p_org;
  if not found or not public.is_org_member(p_org) then
    raise exception 'not_authorized' using detail = 'You are not a member of this organization.';
  end if;
  if o.organization_type = 'recipient' then
    raise exception 'not_a_donor' using detail = 'Only donor organizations can list food.';
  end if;
  if p_publish and o.verification_status <> 'verified' then
    raise exception 'organization_not_verified' using detail = 'Your organization must be verified before publishing.';
  end if;
  if p_publish and p_deadline <= now() then
    raise exception 'deadline_passed' using detail = 'The pickup deadline must be in the future.';
  end if;

  insert into public.donations (donor_organization_id, title, description, category, quantity_total, unit,
    prepared_at, pickup_window_start, pickup_deadline, storage_requirements, allergens, pickup_area, status, created_by, published_at)
  values (p_org, trim(p_title), coalesce(trim(p_description), ''), p_category, p_quantity, p_unit,
    p_prepared_at, p_window_start, p_deadline, p_storage, public._clean_allergens(p_allergens), trim(p_pickup_area),
    case when p_publish then 'PUBLISHED'::public.donation_status else 'DRAFT'::public.donation_status end, v_uid,
    case when p_publish then now() end)
  returning id into v_id;

  insert into public.donation_private (donation_id, pickup_address, contact_name, contact_phone, handling_notes)
  values (v_id, coalesce(trim(p_pickup_address), ''), coalesce(trim(p_contact_name), ''), coalesce(trim(p_contact_phone), ''), coalesce(trim(p_handling_notes), ''));

  perform public._audit(case when p_publish then 'donation.publish' else 'donation.create_draft' end, 'donation', v_id,
    jsonb_build_object('quantity', p_quantity, 'unit', p_unit));
  return v_id;
end;
$$;

-- Donor-initiated transitions: publish, cancel, close (stop requests), complete.
create or replace function public.donor_update_donation_status(p_donation uuid, p_action text)
returns public.donation_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  d public.donations;
  c record;
  v_result public.donation_status;
begin
  select * into d from public.donations where id = p_donation for update;
  if not found or not public.is_org_member(d.donor_organization_id) then
    raise exception 'not_authorized' using detail = 'You cannot manage this listing.';
  end if;

  if p_action = 'publish' then
    if d.status <> 'DRAFT' then raise exception 'invalid_transition' using detail = 'Only drafts can be published.'; end if;
    if (select verification_status from public.organizations where id = d.donor_organization_id) <> 'verified' then
      raise exception 'organization_not_verified' using detail = 'Your organization must be verified before publishing.';
    end if;
    if d.pickup_deadline <= now() then raise exception 'deadline_passed' using detail = 'Update the pickup deadline first.'; end if;
    update public.donations set status = 'PUBLISHED', published_at = now() where id = p_donation;
    v_result := 'PUBLISHED';

  elsif p_action = 'cancel' then
    if d.status not in ('DRAFT', 'PUBLISHED', 'PARTIALLY_RESERVED', 'RESERVED', 'CONFIRMED') then
      raise exception 'invalid_transition' using detail = 'This listing can no longer be cancelled.';
    end if;
    for c in select id, recipient_organization_id from public.claims
             where donation_id = p_donation and status in ('PENDING', 'CONFIRMED') loop
      update public.claims set status = 'CANCELLED', decision_reason = 'Listing cancelled by donor' where id = c.id;
      perform public._notify_org(c.recipient_organization_id, 'claim_cancelled', 'Listing cancelled',
        d.title || ' was cancelled by the donor.', jsonb_build_object('claim_id', c.id, 'donation_id', p_donation));
    end loop;
    update public.donations set status = 'CANCELLED', closed_at = coalesce(closed_at, now()) where id = p_donation;
    v_result := 'CANCELLED';

  elsif p_action = 'close' then
    if d.status not in ('PUBLISHED', 'PARTIALLY_RESERVED', 'RESERVED', 'CONFIRMED') then
      raise exception 'invalid_transition' using detail = 'This listing is not accepting requests.';
    end if;
    for c in select id, recipient_organization_id from public.claims where donation_id = p_donation and status = 'PENDING' loop
      update public.claims set status = 'CANCELLED', decision_reason = 'Listing closed by donor' where id = c.id;
      perform public._notify_org(c.recipient_organization_id, 'claim_cancelled', 'Request closed',
        d.title || ' stopped accepting requests.', jsonb_build_object('claim_id', c.id, 'donation_id', p_donation));
    end loop;
    update public.donations set closed_at = now() where id = p_donation;
    v_result := public._refresh_donation_status(p_donation);

  elsif p_action = 'complete' then
    if d.status <> 'DISTRIBUTION_RECORDED' then
      raise exception 'invalid_transition' using detail = 'Complete a listing after distribution is recorded.';
    end if;
    update public.donations set status = 'COMPLETED' where id = p_donation;
    v_result := 'COMPLETED';
  else
    raise exception 'invalid_action' using detail = 'Unknown action.';
  end if;

  perform public._audit('donation.' || p_action, 'donation', p_donation,
    jsonb_build_object('from', d.status, 'to', v_result));
  return v_result;
end;
$$;

-- ---------- Claims ----------
create or replace function public.create_claim(
  p_donation uuid,
  p_recipient_org uuid,
  p_quantity numeric,
  p_note text,
  p_idempotency_key text
)
returns public.claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  o public.organizations;
  d public.donations;
  v_existing public.claims;
  v_claim public.claims;
  v_available numeric;
begin
  -- Recipient eligibility (rejected before any data changes).
  select * into o from public.organizations where id = p_recipient_org;
  if not found or not public.is_org_member(p_recipient_org) then
    raise exception 'not_authorized' using detail = 'You are not a member of this organization.';
  end if;
  if o.organization_type = 'donor' then
    raise exception 'not_a_recipient' using detail = 'Only recipient organizations can request donations.';
  end if;
  if o.verification_status <> 'verified' then
    raise exception 'organization_not_verified' using detail = 'Your organization must be verified before it can submit claims.';
  end if;

  -- Lock the listing: concurrent requests for the same listing queue here.
  select * into d from public.donations where id = p_donation for update;
  if not found then raise exception 'not_found' using detail = 'Listing not found.'; end if;

  -- Idempotency: a retried request returns the claim it already created.
  select * into v_existing from public.claims
   where recipient_organization_id = p_recipient_org and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.donation_id <> p_donation then
      raise exception 'idempotency_key_reused' using detail = 'This request key was used for another listing.';
    end if;
    return v_existing;
  end if;

  if (select count(*) from public.claims
       where recipient_organization_id = p_recipient_org and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using detail = 'Too many requests. Try again later.';
  end if;
  if d.donor_organization_id = p_recipient_org then
    raise exception 'own_listing' using detail = 'You cannot request your own listing.';
  end if;
  if d.status not in ('PUBLISHED', 'PARTIALLY_RESERVED') or d.closed_at is not null then
    raise exception 'listing_not_open' using detail = 'This listing is not accepting requests.';
  end if;
  if d.pickup_deadline <= now() then
    raise exception 'deadline_passed' using detail = 'The pickup deadline has passed.';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using detail = 'Enter a quantity greater than zero.';
  end if;

  v_available := d.quantity_total - public._donation_holding(p_donation);
  if p_quantity > v_available then
    raise exception 'insufficient_quantity' using detail = format('Only %s %s are still available.', v_available, d.unit);
  end if;

  begin
    insert into public.claims (donation_id, recipient_organization_id, requested_quantity, note, idempotency_key, requested_by)
    values (p_donation, p_recipient_org, p_quantity, coalesce(trim(p_note), ''), p_idempotency_key, v_uid)
    returning * into v_claim;
  exception when unique_violation then
    raise exception 'claim_already_open' using detail = 'Your organization already has an open request for this listing.';
  end;

  perform public._refresh_donation_status(p_donation);
  perform public._notify_org(d.donor_organization_id, 'claim_requested', 'New claim request',
    o.name || ' requested ' || p_quantity || ' ' || d.unit || ' of ' || d.title || '.',
    jsonb_build_object('claim_id', v_claim.id, 'donation_id', p_donation));
  perform public._audit('claim.create', 'claim', v_claim.id,
    jsonb_build_object('donation_id', p_donation, 'quantity', p_quantity));
  return v_claim;
end;
$$;

create or replace function public.respond_to_claim(p_claim uuid, p_accept boolean, p_approved_quantity numeric default null, p_reason text default null)
returns public.claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  c public.claims;
  d public.donations;
  v_qty numeric;
begin
  select * into c from public.claims where id = p_claim;
  if not found then raise exception 'not_found' using detail = 'Claim not found.'; end if;
  select * into d from public.donations where id = c.donation_id for update;
  if not public.is_org_member(d.donor_organization_id) then
    raise exception 'not_authorized' using detail = 'Only the donor can respond to this request.';
  end if;
  select * into c from public.claims where id = p_claim for update;
  if c.status <> 'PENDING' then
    raise exception 'invalid_transition' using detail = 'This request was already answered.';
  end if;
  if d.status = 'FLAGGED_FOR_REVIEW' then
    raise exception 'listing_on_hold' using detail = 'This listing is on a safety hold.';
  end if;

  if p_accept then
    v_qty := coalesce(p_approved_quantity, c.requested_quantity);
    if v_qty <= 0 or v_qty > c.requested_quantity then
      raise exception 'invalid_quantity' using detail = 'Approve between 1 and the requested quantity.';
    end if;
    update public.claims set status = 'CONFIRMED', approved_quantity = v_qty where id = p_claim returning * into c;
    perform public._notify_org(c.recipient_organization_id, 'claim_confirmed', 'Request confirmed',
      d.title || ': ' || v_qty || ' ' || d.unit || ' confirmed. Pickup details are now visible.',
      jsonb_build_object('claim_id', p_claim, 'donation_id', d.id));
  else
    update public.claims set status = 'REJECTED', decision_reason = nullif(trim(p_reason), '') where id = p_claim returning * into c;
    perform public._notify_org(c.recipient_organization_id, 'claim_rejected', 'Request declined',
      d.title || coalesce(': ' || nullif(trim(p_reason), ''), ''), jsonb_build_object('claim_id', p_claim, 'donation_id', d.id));
  end if;

  perform public._refresh_donation_status(d.id);
  perform public._audit(case when p_accept then 'claim.confirm' else 'claim.reject' end, 'claim', p_claim,
    jsonb_build_object('approved_quantity', c.approved_quantity, 'reason', nullif(trim(p_reason), '')));
  return c;
end;
$$;

create or replace function public.cancel_claim(p_claim uuid, p_reason text default null)
returns public.claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  c public.claims;
  d public.donations;
begin
  select * into c from public.claims where id = p_claim;
  if not found or not public.is_org_member(c.recipient_organization_id) then
    raise exception 'not_authorized' using detail = 'You cannot cancel this request.';
  end if;
  select * into d from public.donations where id = c.donation_id for update;
  select * into c from public.claims where id = p_claim for update;
  if c.status not in ('PENDING', 'CONFIRMED') then
    raise exception 'invalid_transition' using detail = 'This request can no longer be cancelled.';
  end if;
  update public.claims set status = 'CANCELLED', decision_reason = nullif(trim(p_reason), '') where id = p_claim returning * into c;
  perform public._refresh_donation_status(d.id);
  perform public._notify_org(d.donor_organization_id, 'claim_cancelled', 'Request cancelled',
    'A recipient cancelled their request for ' || d.title || '.', jsonb_build_object('claim_id', p_claim, 'donation_id', d.id));
  perform public._audit('claim.cancel', 'claim', p_claim, jsonb_build_object('reason', nullif(trim(p_reason), '')));
  return c;
end;
$$;

-- ---------- Pickup & distribution ----------
create or replace function public.record_pickup(p_claim uuid, p_quantity numeric, p_notes text, p_idempotency_key text)
returns public.pickup_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  c public.claims;
  d public.donations;
  v_existing public.pickup_records;
  v_pickup public.pickup_records;
begin
  select * into c from public.claims where id = p_claim;
  if not found then raise exception 'not_found' using detail = 'Claim not found.'; end if;
  select * into d from public.donations where id = c.donation_id for update;
  if not public.is_org_member(d.donor_organization_id) then
    raise exception 'not_authorized' using detail = 'Only the donor confirms the handover.';
  end if;
  select * into c from public.claims where id = p_claim for update;

  select * into v_existing from public.pickup_records where claim_id = p_claim;
  if found then
    if v_existing.idempotency_key = p_idempotency_key then return v_existing; end if;
    raise exception 'pickup_already_recorded' using detail = 'A pickup is already recorded for this request.';
  end if;
  if c.status <> 'CONFIRMED' then
    raise exception 'invalid_transition' using detail = 'Only confirmed requests can be picked up.';
  end if;
  if p_quantity is null or p_quantity <= 0 or p_quantity > c.approved_quantity then
    raise exception 'invalid_quantity' using detail = format('Record between 1 and %s %s.', c.approved_quantity, d.unit);
  end if;

  insert into public.pickup_records (claim_id, quantity_picked_up, confirmed_by, handover_notes, idempotency_key)
  values (p_claim, p_quantity, v_uid, coalesce(trim(p_notes), ''), p_idempotency_key)
  returning * into v_pickup;

  update public.claims
     set status = case when p_quantity < c.approved_quantity then 'PARTIALLY_PICKED_UP'::public.claim_status else 'PICKED_UP'::public.claim_status end
   where id = p_claim;
  -- First handover closes the listing to new requests; the rest of the quantity stays with open claims.
  update public.donations set closed_at = coalesce(closed_at, now()) where id = d.id;
  perform public._refresh_donation_status(d.id);

  perform public._notify_org(c.recipient_organization_id, 'pickup_confirmed', 'Pickup recorded',
    p_quantity || ' ' || d.unit || ' of ' || d.title || ' handed over.', jsonb_build_object('claim_id', p_claim, 'donation_id', d.id));
  perform public._audit('pickup.confirm', 'claim', p_claim,
    jsonb_build_object('quantity', p_quantity, 'approved', c.approved_quantity));
  return v_pickup;
end;
$$;

create or replace function public.mark_pickup_failed(p_claim uuid, p_reason text)
returns public.claims
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  c public.claims;
  d public.donations;
begin
  select * into c from public.claims where id = p_claim;
  if not found then raise exception 'not_found' using detail = 'Claim not found.'; end if;
  select * into d from public.donations where id = c.donation_id for update;
  if not public.is_org_member(d.donor_organization_id) then
    raise exception 'not_authorized' using detail = 'Only the donor can mark a failed pickup.';
  end if;
  select * into c from public.claims where id = p_claim for update;
  if c.status <> 'CONFIRMED' then
    raise exception 'invalid_transition' using detail = 'Only confirmed requests can fail pickup.';
  end if;
  update public.claims set status = 'PICKUP_FAILED', decision_reason = nullif(trim(p_reason), '') where id = p_claim returning * into c;
  perform public._refresh_donation_status(d.id);
  perform public._notify_org(c.recipient_organization_id, 'pickup_failed', 'Pickup marked as missed',
    d.title || coalesce(': ' || nullif(trim(p_reason), ''), ''), jsonb_build_object('claim_id', p_claim, 'donation_id', d.id));
  perform public._audit('pickup.fail', 'claim', p_claim, jsonb_build_object('reason', nullif(trim(p_reason), '')));
  return c;
end;
$$;

create or replace function public.record_distribution(
  p_claim uuid,
  p_quantity numeric,
  p_recipient_count integer,
  p_notes text,
  p_idempotency_key text,
  p_distributed_at timestamptz default now()
)
returns public.distribution_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  c public.claims;
  d public.donations;
  v_existing public.distribution_records;
  v_record public.distribution_records;
  v_picked numeric;
  v_already numeric;
begin
  select * into c from public.claims where id = p_claim;
  if not found or not public.is_org_member(c.recipient_organization_id) then
    raise exception 'not_authorized' using detail = 'Only the recipient records distribution.';
  end if;
  -- Same lock order as every other writer: listing first, then claim.
  select * into d from public.donations where id = c.donation_id for update;
  select * into c from public.claims where id = p_claim for update;
  select * into v_existing from public.distribution_records where claim_id = p_claim and idempotency_key = p_idempotency_key;
  if found then return v_existing; end if;
  if c.status not in ('PICKED_UP', 'PARTIALLY_PICKED_UP', 'DISTRIBUTED') then
    raise exception 'invalid_transition' using detail = 'Record distribution after pickup.';
  end if;

  select quantity_picked_up into v_picked from public.pickup_records where claim_id = p_claim;
  select coalesce(sum(quantity_distributed), 0) into v_already from public.distribution_records where claim_id = p_claim;
  if p_quantity is null or p_quantity <= 0 or v_already + p_quantity > v_picked then
    raise exception 'exceeds_collected' using detail = format('You can record up to %s more.', v_picked - v_already);
  end if;
  if p_distributed_at > now() + interval '5 minutes' then
    raise exception 'invalid_date' using detail = 'Distribution time cannot be in the future.';
  end if;

  insert into public.distribution_records (claim_id, quantity_distributed, distributed_at, recorded_by, recipient_count, notes, idempotency_key)
  values (p_claim, p_quantity, coalesce(p_distributed_at, now()), v_uid, p_recipient_count, coalesce(trim(p_notes), ''), p_idempotency_key)
  returning * into v_record;
  update public.claims set status = 'DISTRIBUTED' where id = p_claim and status <> 'DISTRIBUTED';

  perform public._refresh_donation_status(d.id);
  perform public._notify_org(d.donor_organization_id, 'distribution_recorded', 'Food distributed',
    p_quantity || ' ' || d.unit || ' of ' || d.title || ' reached beneficiaries.', jsonb_build_object('claim_id', p_claim, 'donation_id', d.id));
  perform public._audit('distribution.record', 'claim', p_claim,
    jsonb_build_object('quantity', p_quantity, 'recipient_count', p_recipient_count));
  return v_record;
end;
$$;

-- ---------- Moderation ----------
create or replace function public.report_listing(p_donation uuid, p_reason public.report_reason, p_details text, p_org uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  d public.donations;
  v_id uuid;
begin
  select * into d from public.donations where id = p_donation;
  if not found or not (d.status in ('PUBLISHED', 'PARTIALLY_RESERVED') or public.has_any_claim_on(p_donation)
                       or public.is_org_member(d.donor_organization_id) or public.is_platform_admin()) then
    raise exception 'not_found' using detail = 'Listing not found.';
  end if;
  if p_org is not null and not public.is_org_member(p_org) then
    raise exception 'not_authorized' using detail = 'You are not a member of that organization.';
  end if;
  if (select count(*) from public.moderation_reports where reported_by_user = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited' using detail = 'Too many reports today.';
  end if;
  insert into public.moderation_reports (donation_id, reported_by_user, reported_by_org, reason, details)
  values (p_donation, v_uid, p_org, p_reason, trim(p_details)) returning id into v_id;
  perform public._audit('report.create', 'donation', p_donation, jsonb_build_object('report_id', v_id, 'reason', p_reason));
  return v_id;
end;
$$;

create or replace function public.moderate_report(p_report uuid, p_action text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  r public.moderation_reports;
  d public.donations;
  c record;
begin
  if not public.is_platform_admin() then
    raise exception 'not_authorized' using detail = 'Only administrators can moderate.';
  end if;
  select * into r from public.moderation_reports where id = p_report for update;
  if not found then raise exception 'not_found' using detail = 'Report not found.'; end if;
  select * into d from public.donations where id = r.donation_id for update;

  if p_action = 'hold' then
    if d.status in ('CANCELLED', 'EXPIRED', 'COMPLETED', 'FLAGGED_FOR_REVIEW') then
      raise exception 'invalid_transition' using detail = 'This listing cannot be put on hold.';
    end if;
    update public.donations set status_before_hold = status, status = 'FLAGGED_FOR_REVIEW' where id = d.id;
    perform public._notify_org(d.donor_organization_id, 'moderation', 'Listing on safety hold',
      d.title || ' is paused while a report is reviewed.', jsonb_build_object('donation_id', d.id, 'report_id', p_report));
  elsif p_action = 'release' then
    if d.status <> 'FLAGGED_FOR_REVIEW' then raise exception 'invalid_transition' using detail = 'Listing is not on hold.'; end if;
    update public.donations set status = coalesce(status_before_hold, 'PUBLISHED'), status_before_hold = null where id = d.id;
    perform public._refresh_donation_status(d.id);
    update public.moderation_reports set status = 'resolved', resolved_by = v_uid, resolved_at = now(), resolution = coalesce(nullif(trim(p_note), ''), 'Released') where id = p_report;
    perform public._notify_org(d.donor_organization_id, 'moderation', 'Listing released', d.title || ' is active again.', jsonb_build_object('donation_id', d.id));
  elsif p_action = 'cancel' then
    for c in select id, recipient_organization_id from public.claims where donation_id = d.id and status in ('PENDING', 'CONFIRMED') loop
      update public.claims set status = 'CANCELLED', decision_reason = 'Listing removed by moderation' where id = c.id;
      perform public._notify_org(c.recipient_organization_id, 'claim_cancelled', 'Listing removed', d.title || ' was removed after review.', jsonb_build_object('claim_id', c.id));
    end loop;
    update public.donations set status = 'CANCELLED', status_before_hold = null, closed_at = coalesce(closed_at, now()) where id = d.id;
    update public.moderation_reports set status = 'resolved', resolved_by = v_uid, resolved_at = now(), resolution = coalesce(nullif(trim(p_note), ''), 'Listing cancelled') where id = p_report;
    perform public._notify_org(d.donor_organization_id, 'moderation', 'Listing removed', d.title || ' was cancelled after review.', jsonb_build_object('donation_id', d.id));
  elsif p_action = 'dismiss' then
    update public.moderation_reports set status = 'dismissed', resolved_by = v_uid, resolved_at = now(), resolution = coalesce(nullif(trim(p_note), ''), 'No action needed') where id = p_report;
  else
    raise exception 'invalid_action' using detail = 'Unknown moderation action.';
  end if;

  perform public._audit('moderation.' || p_action, 'donation', d.id,
    jsonb_build_object('report_id', p_report, 'note', nullif(trim(p_note), ''), 'from', d.status));
end;
$$;

-- ---------- Scheduled: expire listings past their deadline (plan §12, run by cron) ----------
create or replace function public.expire_due_donations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  c record;
  v_count integer := 0;
begin
  for d in select id, title, donor_organization_id from public.donations
           where status in ('PUBLISHED', 'PARTIALLY_RESERVED', 'RESERVED') and pickup_deadline <= now()
           for update skip locked loop
    for c in select id, recipient_organization_id from public.claims where donation_id = d.id and status = 'PENDING' loop
      update public.claims set status = 'CANCELLED', decision_reason = 'Pickup deadline passed' where id = c.id;
      perform public._notify_org(c.recipient_organization_id, 'claim_cancelled', 'Request expired',
        d.title || ' passed its pickup deadline before the donor responded.', jsonb_build_object('claim_id', c.id));
    end loop;
    if public._refresh_donation_status(d.id) = 'EXPIRED' then
      perform public._notify_org(d.donor_organization_id, 'listing_expired', 'Listing expired', d.title || ' expired without pickup.', jsonb_build_object('donation_id', d.id));
    end if;
    insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, safe_change_metadata)
    values (null, 'donation.expire_check', 'donation', d.id, '{}'::jsonb);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------- Read helpers ----------
-- Availability without exposing other organizations' claims.
create or replace function public.donation_availability(p_ids uuid[])
returns table (donation_id uuid, quantity_total numeric, reserved numeric, available numeric, open_requests integer)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.quantity_total, h.held, greatest(d.quantity_total - h.held, 0),
         (select count(*)::int from public.claims c where c.donation_id = d.id and c.status in ('PENDING', 'CONFIRMED'))
  from public.donations d
  cross join lateral (select public._donation_holding(d.id) as held) h
  where d.id = any (p_ids)
    and (d.status in ('PUBLISHED', 'PARTIALLY_RESERVED')
         or public.is_org_member(d.donor_organization_id)
         or public.has_any_claim_on(d.id)
         or public.is_platform_admin());
$$;

-- Impact by unit (plan §8). Rescued counts pickup records once; distributed counts distribution records once.
-- p_org null = platform-wide (admins only); otherwise the org's donor + recipient activity.
create or replace function public.impact_by_unit(p_org uuid default null)
returns table (unit public.quantity_unit, listed numeric, reserved numeric, rescued numeric, distributed numeric, completed_donations bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org is null and not public.is_platform_admin() then
    raise exception 'not_authorized' using detail = 'Platform totals are for administrators.';
  end if;
  if p_org is not null and not (public.is_org_member(p_org) or public.is_platform_admin()) then
    raise exception 'not_authorized' using detail = 'You are not a member of this organization.';
  end if;

  return query
  with scoped_donations as (
    select d.* from public.donations d
    where d.published_at is not null and (p_org is null or d.donor_organization_id = p_org)
  ),
  scoped_claims as (
    select c.*, d.unit from public.claims c join public.donations d on d.id = c.donation_id
    where p_org is null or d.donor_organization_id = p_org or c.recipient_organization_id = p_org
  ),
  units as (select unnest(enum_range(null::public.quantity_unit)) as u)
  select u.u,
    coalesce((select sum(sd.quantity_total) from scoped_donations sd where sd.unit = u.u), 0),
    coalesce((select sum(case when sc.status = 'PENDING' then sc.requested_quantity else sc.approved_quantity end)
              from scoped_claims sc where sc.unit = u.u and sc.status in ('PENDING', 'CONFIRMED')), 0),
    coalesce((select sum(pr.quantity_picked_up) from public.pickup_records pr join scoped_claims sc on sc.id = pr.claim_id where sc.unit = u.u), 0),
    coalesce((select sum(dr.quantity_distributed) from public.distribution_records dr join scoped_claims sc on sc.id = dr.claim_id where sc.unit = u.u), 0),
    (select count(*) from scoped_donations sd where sd.unit = u.u and sd.status in ('COMPLETED', 'DISTRIBUTION_RECORDED'))
  from units u;
end;
$$;

create or replace function public.rescued_by_month(p_org uuid default null, p_unit public.quantity_unit default 'servings', p_months integer default 6)
returns table (month date, rescued numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org is null and not public.is_platform_admin() then
    raise exception 'not_authorized' using detail = 'Platform totals are for administrators.';
  end if;
  if p_org is not null and not (public.is_org_member(p_org) or public.is_platform_admin()) then
    raise exception 'not_authorized' using detail = 'You are not a member of this organization.';
  end if;
  return query
  with months as (
    select (date_trunc('month', now() at time zone 'Asia/Manila') - (n || ' months')::interval)::date as m
    from generate_series(0, greatest(least(p_months, 24), 1) - 1) n
  )
  select months.m,
    coalesce((select sum(pr.quantity_picked_up)
      from public.pickup_records pr
      join public.claims c on c.id = pr.claim_id
      join public.donations d on d.id = c.donation_id
      where d.unit = p_unit
        and date_trunc('month', pr.actual_pickup_at at time zone 'Asia/Manila')::date = months.m
        and (p_org is null or d.donor_organization_id = p_org or c.recipient_organization_id = p_org)), 0)
  from months order by months.m;
end;
$$;

-- ---------- Execute privileges ----------
revoke execute on function
  public._require_active_user(), public._audit(text, text, uuid, jsonb), public._notify_org(uuid, text, text, text, jsonb),
  public._claim_holding(public.claims), public._donation_holding(uuid), public._refresh_donation_status(uuid),
  public._clean_allergens(text[]), public.expire_due_donations()
from public, anon, authenticated;

revoke execute on function
  public.register_organization(text, public.organization_type, text, text, text, text, text, text, text[]),
  public.resubmit_verification(uuid, text[]),
  public.decide_verification(uuid, boolean, text),
  public.set_organization_suspension(uuid, boolean, text),
  public.create_donation(uuid, text, text, public.food_category, numeric, public.quantity_unit, timestamptz, timestamptz, timestamptz, public.storage_requirement, text[], text, text, text, text, text, boolean),
  public.donor_update_donation_status(uuid, text),
  public.create_claim(uuid, uuid, numeric, text, text),
  public.respond_to_claim(uuid, boolean, numeric, text),
  public.cancel_claim(uuid, text),
  public.record_pickup(uuid, numeric, text, text),
  public.mark_pickup_failed(uuid, text),
  public.record_distribution(uuid, numeric, integer, text, text, timestamptz),
  public.report_listing(uuid, public.report_reason, text, uuid),
  public.moderate_report(uuid, text, text),
  public.donation_availability(uuid[]),
  public.impact_by_unit(uuid),
  public.rescued_by_month(uuid, public.quantity_unit, integer)
from public;

grant execute on function
  public.register_organization(text, public.organization_type, text, text, text, text, text, text, text[]),
  public.resubmit_verification(uuid, text[]),
  public.decide_verification(uuid, boolean, text),
  public.set_organization_suspension(uuid, boolean, text),
  public.create_donation(uuid, text, text, public.food_category, numeric, public.quantity_unit, timestamptz, timestamptz, timestamptz, public.storage_requirement, text[], text, text, text, text, text, boolean),
  public.donor_update_donation_status(uuid, text),
  public.create_claim(uuid, uuid, numeric, text, text),
  public.respond_to_claim(uuid, boolean, numeric, text),
  public.cancel_claim(uuid, text),
  public.record_pickup(uuid, numeric, text, text),
  public.mark_pickup_failed(uuid, text),
  public.record_distribution(uuid, numeric, integer, text, text, timestamptz),
  public.report_listing(uuid, public.report_reason, text, uuid),
  public.moderate_report(uuid, text, text),
  public.impact_by_unit(uuid),
  public.rescued_by_month(uuid, public.quantity_unit, integer)
to authenticated;

grant execute on function public.donation_availability(uuid[]) to anon, authenticated;
