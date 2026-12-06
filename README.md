# SharePlate — Web

<!-- latest-android-build:start -->
## Latest Android Preview Build

**Newest EAS build:** [9f58607d-0299-480d-add7-044b3e65afca](https://expo.dev/accounts/ransu01s-team/projects/shareplate/builds/9f58607d-0299-480d-add7-044b3e65afca)

**APK:** [Download the latest Android preview APK](https://expo.dev/artifacts/eas/7Q3-EaPYu_7DhxgzjcqQYbx1Dm6l8U2MKVddWoq3Clg.apk)

_This section is updated automatically after each successful EAS preview build._
<!-- latest-android-build:end -->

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
| Volunteer delivery | Individual volunteer profiles; confirmed claims create optional delivery tasks; volunteers can accept and update task progress, while exact addresses and contacts stay hidden until acceptance |
| Moderation | `report_listing()`, `moderate_report()` (hold / release / cancel / dismiss) |
| Notifications | In-app rows written by the same transactions; bell in the dashboard header. Rows double as an outbox for email (see below) |
| Reminders | `pg_cron` runs `send_due_reminders()` every 10 minutes: one pickup reminder per confirmed claim (both sides), one "closes soon" warning per unclaimed listing |
| AI drafts | `POST /api/ai/listing-draft`: signed-in donor only, 10/hour and 40/day per user (enforced in the database), only food facts sent, output validated, labelled as a draft and confirmed by the donor. Without `GEMINI_API_KEY` the form falls back to a template |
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
    20261021000007_email_delivery_schedule.sql  every-minute email delivery via pg_net
    20261207000008_volunteer_delivery.sql  volunteer profiles, delivery tasks, privacy-safe task functions
  functions/deliver-notifications/       email worker (Edge Function, deployed)
  seed.sql                               fictional donors + listings (already applied)
  tests/db_rules_test.sql                43 rule checks; runs in a transaction and rolls back
  tests/db_reminders_ai_test.sql         18 checks for reminders, outbox and AI rate limit
```

The original seven migrations are applied to the live project. Apply the volunteer migration before using `/volunteer` against that project. Run the test files from the SQL editor:
each block ends with an error message containing JSON like `{"total": 43, "passed": 43, "failures": []}`.
That error is deliberate: it rolls back everything the test created.

## App structure

```
src/
  app/(public)        landing, listings, listing detail, about
  app/(auth)          login, register, onboarding
  app/donor|recipient|volunteer|admin   role dashboards with server-side role guards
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
GEMINI_API_KEY=your_server_only_key
AI_MODEL=gemini-3.6-flash   # optional
```

Restart `npm run dev`. On Vercel, add the same variables in Project → Settings → Environment Variables.

## Email notifications

The pieces are all live on the `shareplate` project:

- Notifications are queued with `delivery_status = 'pending'` in the same transaction as the event.
- `pg_cron` calls `trigger_notification_delivery()` every minute; it only calls the worker when something is waiting.
- The `deliver-notifications` Edge Function checks a shared secret kept in Vault, emails each active
  member of the target organization separately through Resend, and reports sent / skipped / failed.
- Failed sends retry after 5, 10, 20 and 40 minutes and stop after 5 attempts. The claim or pickup
  that created the notification is never affected.

`RESEND_API_KEY` is set (2026-10-21), so emails go out within a minute of the event.

Optional secrets: `EMAIL_FROM` (defaults to `SharePlate <onboarding@resend.dev>`, Resend's test
sender, which only delivers to your own Resend account email until you verify a domain) and
`SITE_URL` (link in emails, defaults to `http://localhost:3000`; set it to your Vercel URL later).

Push notifications arrive with the mobile app (Expo push) on the same queue.

## Next steps (plan §15)

- **P7** e2e tests (Playwright), parallel-claim load test, monitoring, backups, Vercel deployment
- Mobile app (Expo) on the same backend
