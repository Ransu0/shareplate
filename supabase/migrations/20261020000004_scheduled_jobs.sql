-- Scheduled expiry (plan §12): every 10 minutes, close listings past their pickup deadline
-- and cancel requests the donor never answered.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'shareplate-expire-due-donations',
  '*/10 * * * *',
  $$select public.expire_due_donations();$$
);
