-- P5 / P6 follow-ups (plan §11, §12):
--   1. Pickup reminders and "listing closes soon" warnings, sent once each by pg_cron.
--   2. Delivery bookkeeping so notifications work as an outbox: rows are written in the
--      business transaction; a separate worker sends email and reports back. A failed
--      send never touches the claim or pickup that produced the notification.
--   3. AI generation log with a per-user rate limit, enforced in the database.
--   4. Owners may delete their own verification uploads until an application uses them,
--      so the app can remove files that fail the content check.

-- ---------- 1. Reminders ----------
alter table public.claims add column pickup_reminder_sent_at timestamptz;
alter table public.donations add column expiry_warning_sent_at timestamptz;

create or replace function public.send_due_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  d record;
  v_count integer := 0;
  v_when text;
begin
  -- Confirmed pickups: window opens within 60 minutes, or the deadline is within 90 minutes.
  for c in
    select cl.id, cl.recipient_organization_id, cl.approved_quantity,
           dn.id as donation_id, dn.title, dn.unit, dn.donor_organization_id, dn.pickup_window_start, dn.pickup_deadline
    from public.claims cl
    join public.donations dn on dn.id = cl.donation_id
    where cl.status = 'CONFIRMED'
      and cl.pickup_reminder_sent_at is null
      and dn.pickup_deadline > now()
      and (dn.pickup_window_start <= now() + interval '60 minutes' or dn.pickup_deadline <= now() + interval '90 minutes')
    for update of cl skip locked
  loop
    update public.claims set pickup_reminder_sent_at = now() where id = c.id;
    v_when := to_char(c.pickup_window_start at time zone 'Asia/Manila', 'FMHH12:MI AM') || ' – '
           || to_char(c.pickup_deadline at time zone 'Asia/Manila', 'FMHH12:MI AM');
    perform public._notify_org(c.recipient_organization_id, 'pickup_reminder', 'Pickup coming up',
      'Collect ' || trim(to_char(c.approved_quantity, 'FM999999990.##')) || ' ' || c.unit || ' of ' || c.title || ' between ' || v_when || '.',
      jsonb_build_object('claim_id', c.id, 'donation_id', c.donation_id));
    perform public._notify_org(c.donor_organization_id, 'pickup_reminder', 'Pickup coming up',
      'A recipient is collecting ' || c.title || ' between ' || v_when || '. Have it ready.',
      jsonb_build_object('claim_id', c.id, 'donation_id', c.donation_id));
    v_count := v_count + 1;
  end loop;

  -- Open listings with quantity left and a deadline within 2 hours.
  for d in
    select dn.id, dn.title, dn.donor_organization_id, dn.pickup_deadline
    from public.donations dn
    where dn.status in ('PUBLISHED', 'PARTIALLY_RESERVED')
      and dn.expiry_warning_sent_at is null
      and dn.pickup_deadline > now()
      and dn.pickup_deadline <= now() + interval '2 hours'
      and dn.quantity_total > public._donation_holding(dn.id)
    for update skip locked
  loop
    update public.donations set expiry_warning_sent_at = now() where id = d.id;
    perform public._notify_org(d.donor_organization_id, 'listing_expiring', 'Listing closes soon',
      d.title || ' closes at ' || to_char(d.pickup_deadline at time zone 'Asia/Manila', 'FMHH12:MI AM') || ' with quantity still unclaimed.',
      jsonb_build_object('donation_id', d.id));
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.send_due_reminders() from public, anon, authenticated;

select cron.schedule(
  'shareplate-send-reminders',
  '*/10 * * * *',
  $$select public.send_due_reminders();$$
);

-- ---------- 2. Notification delivery (outbox) ----------
alter table public.notifications
  add column delivery_attempts smallint not null default 0 check (delivery_attempts between 0 and 20),
  add column next_attempt_at timestamptz not null default now(),
  add column last_delivery_error text check (last_delivery_error is null or char_length(last_delivery_error) <= 500),
  add column delivered_at timestamptz;

create index notifications_delivery_queue on public.notifications (next_attempt_at) where delivery_status = 'pending';

-- The worker takes a batch with a 10-minute lease, so a crashed worker's rows come back.
create or replace function public.claim_notification_batch(p_limit integer default 50)
returns table (id uuid, event_type text, title text, body text, payload jsonb, attempt smallint, recipients text[])
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with picked as (
    select n.id from public.notifications n
    where n.delivery_status = 'pending' and n.next_attempt_at <= now()
    order by n.next_attempt_at
    limit least(greatest(coalesce(p_limit, 50), 1), 200)
    for update skip locked
  ), leased as (
    update public.notifications n
    set delivery_attempts = n.delivery_attempts + 1, next_attempt_at = now() + interval '10 minutes'
    from picked where n.id = picked.id
    returning n.id, n.event_type, n.title, n.body, n.payload, n.delivery_attempts, n.user_id, n.organization_id
  )
  select l.id, l.event_type, l.title, l.body, l.payload, l.delivery_attempts,
    array(
      select distinct u.email::text from auth.users u
      join public.profiles p on p.id = u.id and p.account_status = 'active'
      where u.email is not null
        and (u.id = l.user_id or u.id in (
          select m.user_id from public.organization_memberships m
          where m.organization_id = l.organization_id and m.membership_status = 'active'))
    )
  from leased l;
end;
$$;

-- p_result: 'sent', 'skipped' (nobody to email / event not emailed) or 'failed' (retry with backoff, give up after 5).
create or replace function public.report_notification_delivery(p_id uuid, p_result text, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_result not in ('sent', 'skipped', 'failed') then
    raise exception 'invalid_input' using detail = 'Unknown delivery result.';
  end if;
  update public.notifications n set
    delivery_status = case
      when p_result = 'sent' then 'sent'
      when p_result = 'skipped' then 'skipped'
      when n.delivery_attempts >= 5 then 'failed'
      else 'pending' end,
    delivered_at = case when p_result = 'sent' then now() else n.delivered_at end,
    last_delivery_error = case when p_result = 'failed' then left(coalesce(p_error, 'unknown error'), 500) else null end,
    next_attempt_at = case when p_result = 'failed' then now() + make_interval(mins => 5 * power(2, n.delivery_attempts - 1)::integer) else n.next_attempt_at end
  where n.id = p_id and n.delivery_status = 'pending';
end;
$$;

revoke execute on function public.claim_notification_batch(integer), public.report_notification_delivery(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_notification_batch(integer), public.report_notification_delivery(uuid, text, text) to service_role;

-- ---------- 3. AI generations: log + rate limit ----------
alter table public.ai_generations drop constraint ai_generations_status_check;
alter table public.ai_generations add constraint ai_generations_status_check
  check (status in ('pending', 'succeeded', 'failed', 'rejected_invalid', 'rate_limited'));
create index ai_generations_requester_recent on public.ai_generations (requested_by, created_at desc);

-- Returns a generation id, or null when the caller is over the limit (10 per hour, 40 per day).
-- Only metadata is stored: never the prompt or the output.
create or replace function public.start_ai_generation(p_task text, p_model text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._require_active_user();
  v_hour integer;
  v_day integer;
  v_id uuid;
begin
  if p_task is distinct from 'listing_description' then
    raise exception 'invalid_input' using detail = 'Unsupported AI task.';
  end if;
  if not exists (
    select 1 from public.organization_memberships m
    join public.organizations o on o.id = m.organization_id
    where m.user_id = v_uid and m.membership_status = 'active' and o.organization_type in ('donor', 'both')
  ) then
    raise exception 'not_a_donor' using detail = 'Only donor organizations can use listing drafts.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ai_generation:' || v_uid::text, 0));
  select count(*) filter (where g.created_at > now() - interval '1 hour'), count(*)
    into v_hour, v_day
  from public.ai_generations g
  where g.requested_by = v_uid and g.created_at > now() - interval '1 day' and g.status <> 'rate_limited';

  if v_hour >= 10 or v_day >= 40 then
    insert into public.ai_generations (requested_by, task_type, provider_model, status)
    values (v_uid, p_task, left(coalesce(p_model, ''), 80), 'rate_limited');
    return null;
  end if;

  insert into public.ai_generations (requested_by, task_type, provider_model, status)
  values (v_uid, p_task, left(coalesce(p_model, ''), 80), 'pending')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.finish_ai_generation(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := public._require_active_user();
begin
  if p_status not in ('succeeded', 'failed', 'rejected_invalid') then
    raise exception 'invalid_input' using detail = 'Unknown AI result.';
  end if;
  update public.ai_generations set status = p_status
  where id = p_id and requested_by = v_uid and status = 'pending';
end;
$$;

-- The donor reviewed the draft and saved it on a listing.
create or replace function public.mark_ai_generation_reviewed(p_id uuid, p_donation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := public._require_active_user();
begin
  if not public.is_donation_donor_member(p_donation) then
    raise exception 'not_authorized' using detail = 'You can only link drafts to your own listings.';
  end if;
  update public.ai_generations
  set reviewed_at = now(), related_entity_type = 'donation', related_entity_id = p_donation
  where id = p_id and requested_by = v_uid and status = 'succeeded' and reviewed_at is null;
end;
$$;

revoke execute on function public.start_ai_generation(text, text), public.finish_ai_generation(uuid, text),
  public.mark_ai_generation_reviewed(uuid, uuid) from public, anon;
grant execute on function public.start_ai_generation(text, text), public.finish_ai_generation(uuid, text),
  public.mark_ai_generation_reviewed(uuid, uuid) to authenticated;

-- ---------- 4. Removing rejected uploads ----------
-- Users cannot read verification_applications directly, so the policy asks a helper.
create or replace function public.is_submitted_document(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.verification_applications va where p_path = any (va.document_paths));
$$;
revoke execute on function public.is_submitted_document(text) from public, anon;
grant execute on function public.is_submitted_document(text) to authenticated;

create policy verification_docs_remove_unsubmitted on storage.objects for delete to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.is_submitted_document(name)
  );
