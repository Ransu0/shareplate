-- SharePlate access control (plan §4, §10)
-- RLS on every table. Clients get SELECT where policies allow; almost every write goes
-- through SECURITY DEFINER functions (next migration) that check membership explicitly.

-- Audit actor is kept as a plain uuid: an FK with ON DELETE SET NULL would try to
-- update the append-only log.
alter table public.audit_logs drop constraint if exists audit_logs_actor_user_id_fkey;

-- ---------- Permission helpers ----------
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins pa
    join public.profiles p on p.id = pa.user_id
    where pa.user_id = (select auth.uid()) and p.account_status = 'active'
  );
$$;

-- Active member of an active profile; optionally restricted to roles.
create or replace function public.is_org_member(p_org uuid, p_roles public.membership_role[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships m
    join public.profiles p on p.id = m.user_id
    where m.organization_id = p_org
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
      and p.account_status = 'active'
      and (p_roles is null or m.role = any (p_roles))
  );
$$;

create or replace function public.my_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.organization_id
  from public.organization_memberships m
  join public.profiles p on p.id = m.user_id
  where m.user_id = (select auth.uid())
    and m.membership_status = 'active'
    and p.account_status = 'active';
$$;

-- Recipient org with a claim on the donation that has been confirmed (or later).
create or replace function public.has_confirmed_claim_on(p_donation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.claims c
    where c.donation_id = p_donation
      and c.status in ('CONFIRMED', 'PARTIALLY_PICKED_UP', 'PICKED_UP', 'DISTRIBUTED')
      and c.recipient_organization_id in (select public.my_org_ids())
  );
$$;

create or replace function public.has_any_claim_on(p_donation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.claims c
    where c.donation_id = p_donation
      and c.recipient_organization_id in (select public.my_org_ids())
  );
$$;

create or replace function public.is_donation_donor_member(p_donation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.donations d
    where d.id = p_donation and public.is_org_member(d.donor_organization_id)
  );
$$;

-- Party to a claim: recipient member, donor member of its listing, or admin.
create or replace function public.is_claim_party(p_claim uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.claims c
    join public.donations d on d.id = c.donation_id
    where c.id = p_claim
      and (public.is_org_member(c.recipient_organization_id) or public.is_org_member(d.donor_organization_id))
  );
$$;

-- ---------- Privileges: deny by default, then grant narrowly ----------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant select on public.organizations, public.donations, public.donation_images to anon, authenticated;
grant select on
  public.profiles, public.platform_admins, public.organization_contacts, public.organization_memberships,
  public.verification_applications, public.donation_private, public.claims, public.pickup_records,
  public.distribution_records, public.notifications, public.audit_logs, public.ai_generations,
  public.moderation_reports
to authenticated;

-- Column-level updates only; status, roles and verification never change from a client.
grant update (display_name, phone) on public.profiles to authenticated;
grant update (name, about, city, barangay) on public.organizations to authenticated;
grant update (address_line, contact_name, contact_phone) on public.organization_contacts to authenticated;
grant update (title, description, category, quantity_total, unit, prepared_at, pickup_window_start,
  pickup_deadline, storage_requirements, allergens, pickup_area) on public.donations to authenticated;
grant update (pickup_address, contact_name, contact_phone, handling_notes) on public.donation_private to authenticated;
grant insert, delete on public.donation_images to authenticated;
grant update (sort_order) on public.donation_images to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Helpers are needed by policies for every role.
revoke execute on function public.is_platform_admin(), public.is_org_member(uuid, public.membership_role[]),
  public.my_org_ids(), public.has_confirmed_claim_on(uuid), public.has_any_claim_on(uuid),
  public.is_donation_donor_member(uuid), public.is_claim_party(uuid) from public;
grant execute on function public.is_platform_admin(), public.is_org_member(uuid, public.membership_role[]),
  public.my_org_ids(), public.has_confirmed_claim_on(uuid), public.has_any_claim_on(uuid),
  public.is_donation_donor_member(uuid), public.is_claim_party(uuid) to anon, authenticated;
revoke execute on function public.handle_new_user(), public.touch_updated_at(), public.forbid_audit_change() from public, anon, authenticated;

-- ---------- Enable RLS everywhere ----------
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_contacts enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.verification_applications enable row level security;
alter table public.donations enable row level security;
alter table public.donation_private enable row level security;
alter table public.donation_images enable row level security;
alter table public.claims enable row level security;
alter table public.pickup_records enable row level security;
alter table public.distribution_records enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.ai_generations enable row level security;
alter table public.moderation_reports enable row level security;

-- profiles: yourself, people in your organizations, admins
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.is_platform_admin()
    or exists (
      select 1 from public.organization_memberships m
      where m.user_id = profiles.id and m.organization_id in (select public.my_org_ids())
    )
  );
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- platform_admins: you can see whether you are one
create policy admins_select_self on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()) or public.is_platform_admin());

-- organizations: verified ones are public; members and admins see their own in any state
create policy organizations_select on public.organizations for select to anon, authenticated
  using (
    verification_status = 'verified'
    or public.is_org_member(id)
    or public.is_platform_admin()
  );
create policy organizations_update on public.organizations for update to authenticated
  using (public.is_org_member(id, array['owner', 'manager']::public.membership_role[]))
  with check (public.is_org_member(id, array['owner', 'manager']::public.membership_role[]));

-- organization_contacts: members and admins
create policy org_contacts_select on public.organization_contacts for select to authenticated
  using (public.is_org_member(organization_id) or public.is_platform_admin());
create policy org_contacts_update on public.organization_contacts for update to authenticated
  using (public.is_org_member(organization_id, array['owner', 'manager']::public.membership_role[]))
  with check (public.is_org_member(organization_id, array['owner', 'manager']::public.membership_role[]));

-- memberships: your own rows, your co-members, admins
create policy memberships_select on public.organization_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or organization_id in (select public.my_org_ids())
    or public.is_platform_admin()
  );

-- verification_applications: the organization's members and admins
create policy verification_select on public.verification_applications for select to authenticated
  using (public.is_org_member(organization_id) or public.is_platform_admin());

-- donations: open listings are public; donors see all of theirs; recipients see listings they claimed
create policy donations_select on public.donations for select to anon, authenticated
  using (
    status in ('PUBLISHED', 'PARTIALLY_RESERVED')
    or public.is_org_member(donor_organization_id)
    or public.has_any_claim_on(id)
    or public.is_platform_admin()
  );
create policy donations_update_content on public.donations for update to authenticated
  using (
    status in ('DRAFT', 'PUBLISHED')
    and public.is_org_member(donor_organization_id)
    and not exists (select 1 from public.claims c where c.donation_id = donations.id and c.status not in ('REJECTED', 'CANCELLED'))
  )
  with check (public.is_org_member(donor_organization_id));

-- donation_private: donor members, admins, recipients after confirmation
create policy donation_private_select on public.donation_private for select to authenticated
  using (
    public.is_donation_donor_member(donation_id)
    or public.has_confirmed_claim_on(donation_id)
    or public.is_platform_admin()
  );
create policy donation_private_update on public.donation_private for update to authenticated
  using (public.is_donation_donor_member(donation_id))
  with check (public.is_donation_donor_member(donation_id));

-- donation_images: visible with the listing; donor members manage
create policy donation_images_select on public.donation_images for select to anon, authenticated
  using (exists (select 1 from public.donations d where d.id = donation_images.donation_id));
create policy donation_images_insert on public.donation_images for insert to authenticated
  with check (public.is_donation_donor_member(donation_id) and storage_path like donation_id::text || '/%');
create policy donation_images_update on public.donation_images for update to authenticated
  using (public.is_donation_donor_member(donation_id)) with check (public.is_donation_donor_member(donation_id));
create policy donation_images_delete on public.donation_images for delete to authenticated
  using (public.is_donation_donor_member(donation_id));

-- claims, pickups, distributions: parties and admins (writes via functions only)
create policy claims_select on public.claims for select to authenticated
  using (
    public.is_org_member(recipient_organization_id)
    or public.is_donation_donor_member(donation_id)
    or public.is_platform_admin()
  );
create policy pickups_select on public.pickup_records for select to authenticated
  using (public.is_claim_party(claim_id));
create policy distributions_select on public.distribution_records for select to authenticated
  using (public.is_claim_party(claim_id));

-- notifications: addressed to you or your organization
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) or organization_id in (select public.my_org_ids()));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) or organization_id in (select public.my_org_ids()))
  with check (user_id = (select auth.uid()) or organization_id in (select public.my_org_ids()));

-- audit_logs: admins only, read-only
create policy audit_select_admin on public.audit_logs for select to authenticated
  using (public.is_platform_admin());

-- ai_generations: your own records; admins
create policy ai_select on public.ai_generations for select to authenticated
  using (requested_by = (select auth.uid()) or public.is_platform_admin());

-- moderation_reports: reporter and admins (created via function)
create policy reports_select on public.moderation_reports for select to authenticated
  using (reported_by_user = (select auth.uid()) or public.is_platform_admin());

-- ---------- Storage ----------
-- Listing photos: public read; uploads only by the listing's donor, under "<donation_id>/".
-- Verification documents: private; uploader under "<user_id>/", readable by uploader and admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('donation-images', 'donation-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('verification-documents', 'verification-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy donation_images_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'donation-images'
    and public.is_donation_donor_member(((storage.foldername(name))[1])::uuid)
  );
create policy donation_images_remove on storage.objects for delete to authenticated
  using (
    bucket_id = 'donation-images'
    and public.is_donation_donor_member(((storage.foldername(name))[1])::uuid)
  );

create policy verification_docs_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy verification_docs_read on storage.objects for select to authenticated
  using (
    bucket_id = 'verification-documents'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_platform_admin())
  );
