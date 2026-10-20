# SharePlate — Web

Community food rescue platform, built per the *SharePlate System Architecture Plan*.
Next.js (App Router) + Tailwind + shadcn/ui-style components on **Supabase**
(PostgreSQL, Auth, Storage, RLS). UI follows the Forkable reference with a green palette.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (lifecycle rules)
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
| Claims | `create_claim()` locks the listing row, checks verification, deadline and availability, and honours an idempotency key |
| Pickup & distribution | `record_pickup()` (partial allowed, one per claim), `mark_pickup_failed()`, `record_distribution()` (capped at what was collected, idempotent) |
| Moderation | `report_listing()`, `moderate_report()` (hold / release / cancel / dismiss) |
| Notifications | In-app rows written by the same transactions; bell in the dashboard header |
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
  seed.sql                               fictional donors + listings (already applied)
  tests/db_rules_test.sql                43 rule checks; runs in a transaction and rolls back
```

All five migrations are applied to the live project. Run the rule tests from the SQL editor:
the block ends with an error message containing JSON like `{"total": 43, "passed": 43, "failures": []}`.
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
  features/donations/lifecycle.ts   UI-side mirror of the state machines (tests in tests/unit)
  lib/supabase        server / browser / middleware clients
  lib/validation      zod schemas
  types/database.ts   generated from the live schema
```

## Next steps (plan §15)

- **P5** email/push delivery for notifications (outbox + Edge Function), pickup reminders
- **P6** AI listing drafts on a server route (provider key server-side, schema-validated, human review).
  The form currently offers a template suggestion, which is the plan's non-AI fallback.
- **P7** e2e tests (Playwright), monitoring, backups, Vercel deployment
- Mobile app (Expo) on the same backend
