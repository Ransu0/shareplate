# SharePlate — Handoff for the next assistant

> Paste this whole file into a new chat (ChatGPT or another assistant) to continue the project.
> Last updated: 2026-10-21 (Asia/Manila time). Repo: `github.com/alburolowrencejoy/shareplate` (private), branch `main`.

## 1. Context

You wrote the *SharePlate System Architecture Plan (Integrated Web/Mobile UI)*; this repo implements it.
This file covers only what you can't know from the plan: what was built, the decisions taken along the way,
and where the code differs from the plan.

### Decisions and deviations from the plan
- **Business rules live in Postgres functions**, not in Next.js `server/services`. Each write is one SECURITY DEFINER
  function that checks the caller, locks rows and writes the audit log in one transaction. Server Actions only
  validate input (zod) and call that function. `server/repositories` holds reads only; there is no `services/` folder.
- **No service-role key in the web app.** Every request runs as the signed-in user under RLS. Only the email
  Edge Function uses the service role.
- **The `notifications` table is the outbox** (no separate outbox table): rows are written in the business
  transaction, and a worker delivers them.
- **Email provider: Resend** (the user approved it). **AI provider: Anthropic** (`claude-haiku-5-5` default).
- **Pickup address and contact are in a separate table, `donation_private`**, readable only by the donor, admins
  and recipients with a confirmed claim. This is how the plan's "separate public and private fields" was done.
- **Organization contacts** likewise live in `organization_contacts`, apart from the public `organizations` row.
- **Signup order:** account → confirm email → organization details at `/onboarding`, because organizations and
  documents can only be saved for a signed-in user.
- **shadcn/ui components are hand-written** in `src/components/ui` (the registry wasn't reachable when they were
  built); `components.json` is present, so `npx shadcn add` works locally.
- **Look:** Forkable reference layout with a green palette instead of yellow.
- **Mobile, the monorepo and Figma have not been started.**

## 2. Stack

| Layer | Choice |
|---|---|
| Web | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui-style components (hand-written in `src/components/ui`, Radix + CVA) |
| Backend | Supabase project **`shareplate`**, ref `deazjmnetgtcgswvkcae`, region `ap-southeast-1` (Singapore), Postgres 17 |
| Auth | Supabase Auth (email + password, email confirmation, PKCE), `@supabase/ssr` |
| Storage | Buckets `donation-images` (public, 5 MB, jpeg/png/webp) and `verification-documents` (private, 10 MB, pdf/jpeg/png) |
| Validation | zod (`src/lib/validation/schemas.ts`) |
| Jobs | `pg_cron` + `pg_net` inside Supabase |
| Email | Resend through the Supabase Edge Function `deliver-notifications` (approved by the user) |
| AI | Anthropic Messages API from the server (`claude-haiku-5-5` by default); off until `ANTHROPIC_API_KEY` is set |
| Tests | Vitest (unit) + SQL test blocks run against the database |
| Hosting (planned) | Vercel for web; Expo/EAS for mobile |

Design tokens: all colors are tokens in `src/app/globals.css` (`--brand-50 … --brand-900`,
plus `--tomato`, `--amber`, `--lime`, `--sky`). Font: Poppins via `@fontsource/poppins`.
Food photos fall back to SVG illustrations per category (`src/components/shared/food-art.tsx`).

## 3. Status (plan §15 priorities)

| Priority | Status |
|---|---|
| P0 Foundation, schema, Auth, memberships, RLS, server auth | ✅ Done |
| P1 Verification, listing CRUD, image upload | ✅ Done |
| P2 Discovery and transactional claims | ✅ Done (no parallel-request load test yet) |
| P3 Pickup, partial pickup, distribution, cancel, expiry, audit | ✅ Done |
| P4 Dashboards and impact reporting | ✅ Done |
| P5 Notifications and scheduled jobs | ✅ Done: in-app feed, pickup reminders, closes-soon warnings, expiry, email (first real email delivered 2026-10-21) |
| P6 AI listing drafts | ✅ Done in code; switches on when `ANTHROPIC_API_KEY` is set |
| P7 Hardening, monitoring, backups, pilot | ⬜ Not started |
| Mobile app (Expo) | ⬜ Not started |

Verified on 2026-10-21: typecheck, lint and `next build` pass (21 routes); **39 unit tests**; **43 + 18 database tests** pass.
The user has a progress tracker page on claude.ai (outside the repo); keep this section in sync instead.

## 4. Running it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest unit tests
npm run typecheck
npm run build
```

`.env.local` (not committed; copy `.env.example`):
```
NEXT_PUBLIC_SUPABASE_URL=https://deazjmnetgtcgswvkcae.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # browser-safe key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
ANTHROPIC_API_KEY=                                        # optional, server-only, enables "Draft with AI"
AI_MODEL=claude-haiku-5-5                                 # optional
```
There is **no service-role key** in the app, and none should be added to a `NEXT_PUBLIC_` variable.

Supabase dashboard settings already done: Auth Site URL `http://localhost:3000`, redirect `http://localhost:3000/auth/callback`
(add the Vercel URL when deploying). Edge Function secret `RESEND_API_KEY` is set by the user.

Accounts: the user `alburo.lowrencejoy@dnsc.edu.ph` is a platform admin and owns the verified donor org "bussiness".
Make another admin: `insert into public.platform_admins (user_id) select id from auth.users where email = '...';`

## 5. How the code is organized

```
src/
  app/(public)            /, /listings, /listings/[id], /about
  app/(auth)              /login, /register, /onboarding
  app/donor               overview, listings, listings/new, claims       (layout: requireDonor)
  app/recipient           overview, claims, distributions                (layout: requireRecipient)
  app/admin               overview, verifications, moderation, audit     (layout: requireAdmin)
  app/auth/callback       email-link PKCE exchange
  app/api/ai/listing-draft  POST route for AI drafts
  middleware.ts           refreshes the session; guards /donor /recipient /admin /onboarding
  server/auth/context.ts  getViewer() (verified user + admin flag + memberships, read under RLS), require* guards
  server/repositories/    reads (RLS-scoped): claims.ts, donations.ts, platform.ts
  server/actions/         writes: validate with zod → call ONE database function → revalidatePath
  server/ai/listing-draft.ts   prompt, provider call, output validation (pure, unit-tested)
  server/storage-checks.ts     reads uploaded files back and checks their real type
  features/donations/lifecycle.ts  UI-side mirror of the state machines (the DB is the authority)
  lib/supabase/           server.ts, browser.ts, middleware.ts, env.ts
  lib/validation/schemas.ts    zod schemas for every action
  lib/file-signature.ts   magic-byte detection (JPEG/PNG/WebP/PDF)
  lib/errors.ts           ActionResult type; maps database error codes to friendly messages
  types/database.ts       generated from the live schema (see gotchas)
  types/domain.ts         app-level types (Viewer, Membership, …)
supabase/
  migrations/             0001 core schema · 0002 RLS + storage · 0003 business functions · 0004 expiry cron
                          0005 public impact · 0006 reminders, outbox, AI log, upload cleanup · 0007 email schedule
  functions/deliver-notifications/index.ts   Deno Edge Function (deployed, verify_jwt = false, checks its own secret)
  tests/db_rules_test.sql, tests/db_reminders_ai_test.sql
  seed.sql                fictional donors and listings (already applied)
tests/unit/               lifecycle, file-signature, listing-draft
```

### Server actions (all in `src/server/actions`)
`signIn signUp signOut` · `registerOrganization setActiveOrganization` · `createDonation attachDonationImages updateDonationStatus reportListing`
· `createClaim respondToClaim cancelClaim recordPickup markPickupFailed recordDistribution` · `decideVerification moderateReport getDocumentLink markNotificationsRead`

### Database (16 tables, RLS on all)
`profiles, platform_admins, organizations, organization_contacts, organization_memberships, verification_applications,
donations, donation_private (address/contact, visible only after a confirmed claim), donation_images, claims,
pickup_records, distribution_records, notifications (also the email outbox), audit_logs (append-only), ai_generations, moderation_reports`

Business functions (SECURITY DEFINER, each checks the caller via `_require_active_user()` and membership):
`register_organization, resubmit_verification, decide_verification, set_organization_suspension, create_donation,
donor_update_donation_status, create_claim (row lock + availability + idempotency), respond_to_claim, cancel_claim,
record_pickup (partial allowed, one per claim), mark_pickup_failed, record_distribution (capped at collected, idempotent),
report_listing, moderate_report, impact_by_unit, rescued_by_month, public_impact_totals, donation_availability,
start_ai_generation / finish_ai_generation / mark_ai_generation_reviewed (10/hour, 40/day per user)`.

Worker-only (service_role): `claim_notification_batch, report_notification_delivery, check_delivery_secret`.
Cron-only: `expire_due_donations` (*/10), `send_due_reminders` (*/10), `trigger_notification_delivery` (every minute).

Supabase's security advisor flags the SECURITY DEFINER functions as "callable": that's intentional; each checks the caller.
Re-run the advisor after every schema change and make sure new worker/cron functions are NOT executable by anon/authenticated.

### State machines
Donation: `DRAFT → PUBLISHED → PARTIALLY_RESERVED/RESERVED → CONFIRMED → PARTIALLY_PICKED_UP/PICKED_UP → DISTRIBUTION_RECORDED → COMPLETED`,
plus `CANCELLED`, `EXPIRED`, `FLAGGED_FOR_REVIEW` (safety hold). Claim: `PENDING → CONFIRMED → PARTIALLY_PICKED_UP/PICKED_UP → DISTRIBUTED`,
plus `REJECTED`, `CANCELLED`, `PICKUP_FAILED`. Clients cannot update status columns directly; only the functions can.

### Notifications and email
Business functions insert `notifications` rows (`delivery_status = 'pending'`) in the same transaction.
`pg_cron` → `trigger_notification_delivery()` → `pg_net` POST to the Edge Function with a secret stored in **Vault**
(`delivery_secret`, `delivery_function_url`). The worker leases a batch (10-minute lease), emails each active member of the
target org **separately** through Resend, and reports sent / skipped / failed (backoff 5, 10, 20, 40 min; gives up after 5).
Emailed events: claim_requested, claim_confirmed, claim_rejected, claim_cancelled, pickup_reminder, pickup_failed,
listing_expiring, verification_decision, moderation.

## 6. How to test

- **Unit:** `npm test` (39 tests).
- **Database:** paste `supabase/tests/db_rules_test.sql` (43 checks) and `supabase/tests/db_reminders_ai_test.sql` (18 checks)
  into the Supabase SQL editor. Each block ends by raising `TEST_RESULTS {"total": N, "passed": N, "failures": []}`;
  the exception is deliberate and rolls everything back.
- Add tests with every feature, especially for security, concurrency, idempotency, lifecycle and reporting.

## 7. Conventions

- Commits: Conventional Commits, grouped by feature (`feat(db): …`, `feat(ui): …`, `fix(auth): …`, `docs: …`, `test: …`).
  Author `alburolowrencejoy <lowrencealburo@gmail.com>`.
- Every write path: zod in the action → one database function → `revalidatePath`. Don't add business rules only in components.
- Schema changes only through a new numbered file in `supabase/migrations/`, applied to the live project, then regenerate types.
- Dates are stored in UTC and shown in `Asia/Manila` (`src/lib/format.ts`).
- UI copy: plain, specific, no jargon; errors say what to do next.

## 8. Gotchas

- **Email links only complete in the browser that started the signup** (PKCE). Opened on another device, the email is
  still confirmed but no session is created; the login page tells people to sign in with their password.
  A cross-device fix would be the `token_hash` + `verifyOtp` flow with a custom email template.
- **Resend test sender** (`onboarding@resend.dev`) only delivers to the Resend account's own email and lands in spam.
  Fix for real users: verify a domain in Resend and set the `EMAIL_FROM` Edge Function secret.
- **`src/types/database.ts`** is generated, but two arguments are hand-marked nullable afterwards (`p_prepared_at`,
  `p_recipient_count`) because the generator can't tell. Re-apply after regenerating.
- Local migration filenames (e.g. `20261021000006_…`) differ from the version numbers Supabase recorded when they were
  applied through the API; the names match. Don't re-apply old files.
- Supabase Edge Function code is Deno: it's excluded from the Next.js `tsconfig` and ESLint.
- Admins who also belong to an org land on their org dashboard; the admin pages are under "Switch dashboard" in the sidebar.

## 9. Next steps (suggested order)

1. **P7 testing:** Playwright end-to-end (register → onboard → admin approve → donor lists → recipient claims → pickup → distribution),
   and a parallel-request test proving two recipients can't over-claim the last quantity.
2. **Deploy web to Vercel:** add env vars, add the Vercel URL to Supabase Auth redirects, set `SITE_URL` secret for email links.
3. **Email domain:** verify a domain in Resend, set `EMAIL_FROM`.
4. **P7 hardening:** error monitoring, backup/restore check (Supabase PITR or scheduled dumps), rate-limit review, pilot checklist.
5. **Mobile app** (Expo + React Native + NativeWind + React Native Reusables) in a monorepo (`apps/web`, `apps/mobile`)
   sharing zod schemas and types; push notifications via Expo push on the same notifications queue.
   Ask the user before restructuring the repo into a monorepo.
6. Optional: a "Forgot password" flow (not built yet), cross-device email confirmation (see gotchas).

## 10. About the user

Ransu, IT student at Davao del Norte State College (DNSC). Prefers brief, direct messages, inferring intent without
lots of questions, and step-by-step explanations with concrete commands. Works on Windows; local copy at
`D:\Downloads\shareplate` (pull with `git pull`).
