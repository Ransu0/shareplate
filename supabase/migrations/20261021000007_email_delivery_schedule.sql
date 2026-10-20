-- Email delivery schedule (plan §12).
-- Every minute, if any notification is waiting, the database calls the
-- deliver-notifications Edge Function through pg_net. The function URL and a shared
-- secret live in Vault (set once per project, see README), not in this file.
-- With either missing, the job does nothing; with no email key, the worker answers
-- 503 without touching the queue.
create extension if not exists pg_net with schema extensions;

-- The worker calls this (as service_role) to check the secret it was sent.
create or replace function public.check_delivery_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_secret is not null and p_secret = (
    select decrypted_secret from vault.decrypted_secrets where name = 'delivery_secret' limit 1
  ), false);
$$;
revoke execute on function public.check_delivery_secret(text) from public, anon, authenticated;
grant execute on function public.check_delivery_secret(text) to service_role;

create or replace function public.trigger_notification_delivery()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'delivery_function_url' limit 1);
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'delivery_secret' limit 1);
begin
  if v_url is null or v_secret is null then
    return null;
  end if;
  if not exists (select 1 from public.notifications where delivery_status = 'pending' and next_attempt_at <= now()) then
    return null;
  end if;
  return net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-delivery-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function public.trigger_notification_delivery() from public, anon, authenticated;

select cron.schedule(
  'shareplate-deliver-notifications',
  '* * * * *',
  $$select public.trigger_notification_delivery();$$
);
