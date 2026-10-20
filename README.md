# SharePlate — Web

Community food rescue platform, built per the *SharePlate System Architecture Plan*.
Next.js (App Router) + Tailwind + shadcn/ui-style components on **Supabase**
(PostgreSQL, Auth, Storage, RLS). UI follows the Forkable reference with a green palette.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (lifecycle rules, file checks, AI draft validation)
npm run build
```

`.env.local` is already filled in for the `shareplate` Supabase project. To use another
project, copy `.env.example` and set the URL and **publishable** key. There is no
service-role key anywhere in this app, and none should be added to a `NEXT_PUBLIC_` variable.

## First-time setup (5 minutes)

1. **Supabase Auth URLs.** In the Supabase dashboard → Authentication → URL Configuration, set
   *Site URL* to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to *Redirect URLs*.
   (Add your Vercel URL there too when you deploy.)
2. **Register** at `/register`, confirm the email, then fill in `/onboarding`.
   Your organization starts as *pending*.
3. **Make yourself an admin** (SQL editor):
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
4. Sign in again, open `/admin/verifications`, and approve your organization.
5. To try both sides, register a second account as a recipient, or join a seeded donor
   with the helper at the bottom of `supabase/seed.sql`.

## What is wired

| Area | How it works |
|---|---|
| Sign up / sign in | Supabase Auth via Server Actions; `/auth/callback` exchanges the email link; middleware refreshes the session and guards dashboards |
| Roles | Resolved on the server from `organization_memberships` and `platform_admins` — never from the client |
| Organizations | `register_organization()` creates org + owner membership + verification application in one transaction; documents go to a **private** bucket |
| Verification | Admin approves/rejects (reason required) via `decide_verification()`; documents open through 5-minute signed links |
| Listings | `create_donation()` (draft or publish), photos to the public `donation-images` bucket, `donor_update_donation_status()` for publish / stop requests / cancel / complete |
| Upload checks | Bucket size/type limits, owner-only folders, and a server-side content check: each file's first bytes must really be JPEG/PNG/WebP (photos) or PDF/JPEG/PNG (documents), otherwise it is removed |
| Claims | `create_claim()` locks the listing row, checks verification, deadline and availability, and honours an idempotency key |
| Pickup & distribution | `record_pickup()` (partial allowed, one per claim), `mark_pickup_failed()`, `record_distribution()` (capped at what was collected, idempotent) |
| Moderation | `report_listing()`, `moderate_report()` (hold / release / cancel / dismiss) |
| Notifications | In-app rows written by the same transactions; bell in the dashboard header. Rows double as an outbox for email (see below) |
| Reminders | `pg_cron` runs `send_due_reminders()` every 10 minutes: one pickup reminder per confirmed claim (both sides), one "closes soon" warning per unclaimed listing |
| AI drafts | `POST /api/ai/listing-draft`: signed-in donor only, 10/hour and 40/day per user (enforced in the database), only food facts sent, output validated, labelled as a draft and confirmed by the donor. Without `ANTHROPIC_API_KEY` the form falls back to a template |
| Audit | Every sensitive function writes `audit_logs`; the table is append-only (trigger) and admin-read-only (RLS) |
| Impact | `impact_by_unit()`, `rescued_by_month()`, `public_impact_totals()` — from pickup/distribution records, per unit |
| Expiry | `pg_cron` runs `expire_due_donations()` every 10 minutes |

## Database

```
supabase/
  migrations/
    20261020000001_core_schema.sql       tables, enums, constraints, indexes, triggers
    20261020000002_rls_policies.sql      RLS on every table, column grants, storage buckets/policies
    20261020000003_domain_functions.sql  all transactional business functions
    20261020000004_scheduled_jobs.sql    pg_cron expiry job
    20261020000005_public_impact.sql     homepage totals
    20261021000006_reminders_delivery_ai.sql  reminders job, email outbox, AI log + rate limit, upload cleanup
  functions/deliver-notifications/       email worker (Edge Function, not deployed yet)
  seed.sql                               fictional donors + listings (already applied)
  tests/db_rules_test.sql                43 rule checks; runs in a transaction and rolls back
  tests/db_reminders_ai_test.sql         18 checks for reminders, outbox and AI rate limit
```

All six migrations are applied to the live project. Run the test files from the SQL editor:
each block ends with an error message containing JSON like `{"total": 43, "passed": 43, "failures": []}`.
That error is deliberate: it rolls back everything the test created.

## App structure

```
src/
  app/(public)        landing, listings, listing detail, about
  app/(auth)          login, register, onboarding
  app/donor|recipient|admin   role dashboards (layouts call requireDonor/requireRecipient/requireAdmin)
  app/auth/callback   email confirmation handler
  middleware.ts       session refresh + dashboard guard
  server/auth         getViewer(), role guards
  server/repositories reads (RLS-scoped)
  server/actions      writes: validate with zod → call a database function → revalidate
  server/ai           AI listing draft: prompt, provider call, output validation
  server/storage-checks.ts  server-side content check for uploads
  app/api/ai/listing-draft  AI draft route (auth, rate limit, logging)
  features/donations/lifecycle.ts   UI-side mirror of the state machines (tests in tests/unit)
  lib/supabase        server / browser / middleware clients
  lib/validation      zod schemas
  types/database.ts   generated from the live schema
```

## Turning on AI drafts

Add a server-only key to `.env.local` (never `NEXT_PUBLIC_`):

```
ANTHROPIC_API_KEY=sk-ant-...
AI_MODEL=claude-haiku-5-5   # optional
```

Restart `npm run dev`. On Vercel, add the same variables in Project → Settings → Environment Variables.

## Email notifications

Notifications are already queued with `delivery_status = 'pending'`. The worker in
`supabase/functions/deliver-notifications` sends them through Resend and is **not deployed**,
because an email provider is outside the plan's stack and needs your approval first. To turn it on:

```bash
supabase secrets set RESEND_API_KEY=re_... EMAIL_FROM="SharePlate <noreply@yourdomain>" \
  DELIVERY_SECRET=<random string> SITE_URL=https://your-app.vercel.app
supabase functions deploy deliver-notifications --no-verify-jwt
```

Then schedule it every minute (SQL editor; store the secret in Vault first):

```sql
create extension if not exists pg_net;
select vault.create_secret('<same random string>', 'delivery_secret');
select cron.schedule('shareplate-deliver-notifications', '* * * * *', $$
  select net.http_post(
    url := 'https://deazjmnetgtcgswvkcae.supabase.co/functions/v1/deliver-notifications',
    headers := jsonb_build_object('x-delivery-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'delivery_secret')));
$$);
```

Failed sends retry with backoff (5, 10, 20, 40 minutes) and stop after 5 attempts; the claim or
pickup that created the notification is never affected.

## Next steps (plan §15)

- **P5** approve an email provider, deploy the worker above; push notifications arrive with the mobile app
- **P7** e2e tests (Playwright), parallel-claim load test, monitoring, backups, Vercel deployment
- Mobile app (Expo) on the same backend
