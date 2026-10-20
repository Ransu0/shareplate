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
  if exists (
    select 1
    from public.organization_memberships m
    join public.organizations o on o.id = m.organization_id
    where m.user_id = v_uid
      and m.membership_status = 'active'
      and o.organization_type <> p_type
  ) then
    raise exception 'organization_type_conflict'
      using detail = 'This account already belongs to a different organization type. Use a separate account for donor and recipient roles.';
  end if;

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
