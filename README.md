# Waymate (Phase 1: waybill collection and delivery)

Next.js (App Router) + TypeScript, Supabase (Postgres, Auth, Storage), deployed on Vercel.
Food ordering (`/food`) and the marketplace (`/marketplace`) are "Coming soon" placeholders controlled by `service_settings` flags.

## Status of this code

Written against the v1.0 specification. **It has not been built or run against a real Supabase project yet.**
Only the pure business logic (status transitions, reference generation, phone validation, pickup codes,
webhook signature and idempotency) has been executed: `npm test` (15 tests).
Expect to fix small type or integration issues on the first `npm run typecheck && npm run build`.

## Local setup

1. `npm install`
2. Create a Supabase project. Run `supabase/migrations/0001_phase1_core.sql` (SQL editor, or `supabase db push`).
3. `cp .env.example .env.local` and fill in values. Never commit `.env*`.
4. `npm run dev`

### First admin and agents
Sign up normally (everyone becomes `student`). Then, in the Supabase SQL editor:

```sql
insert into user_roles (user_id, role) select id, 'super_admin' from auth.users where email = 'you@example.com';
-- also grant 'admin' for the operations dashboard, and 'agent' for field staff:
insert into user_roles (user_id, role) select id, 'admin' from auth.users where email = 'you@example.com';
```

There is no in-app role management screen yet (spec: super admin only). Role changes are blocked for everyone except super admins by RLS.

## Environment variables

| Name | Where | Purpose |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY | public | Supabase client |
| SUPABASE_SERVICE_ROLE_KEY | server only | Webhook, tracking lookup, agent/admin status moves |
| PAYMENT_PROVIDER_SECRET_KEY | server only | Paystack secret key (candidate provider) |
| PAYMENT_WEBHOOK_SECRET | server only | Signs/verifies webhooks (for Paystack this is the secret key) |
| PICKUP_CODE_SECRET | server only | Derives collection-point pickup codes |
| NEXT_PUBLIC_APP_URL | public | Payment callback URL |
| NOTIFICATION_PROVIDER_API_KEY | server only | Reserved, notifications not built yet |

## Deploy (Vercel)
Connect the Git repo, set the variables above per environment (separate Supabase projects for preview and production), set the Paystack webhook URL to `https://<domain>/api/payments/webhook`.

## How the key rules are enforced
- **Authorization:** `requireUser([...roles])` on every protected page and action, plus RLS on every table.
- **Students cannot** set status, fee, agent, or mark payments paid (RLS insert check; no update policy).
- **Agents** see only jobs assigned to them (RLS + explicit filter) and move status only via `moveStatus`.
- **Payments:** amount and reference are created server-side; only a signed webhook marks PAID, checked against the stored amount; duplicates are ignored.
- **History:** `waybill_status_events`, `package_handover_events`, `audit_logs` are append-only (triggers).
- **Tracking:** reference + last 4 phone digits, generic error, returns status only.

## Not built yet / owner decisions
- Notifications (email/SMS/WhatsApp): provider not chosen. Messages are drafted in the spec section 11.2.
- Manual payment verification flow (spec allows a controlled process): not implemented; only the webhook marks PAID.
- Proof photo upload to the private `package-evidence` bucket: bucket exists, upload UI not built.
- Admin screens for agents, service settings and role management.
- Shared-store rate limiting (the tracking throttle is per-instance), bot protection.
- Tests for RLS need a live Supabase database (use `supabase start` with pgTAP or an integration suite).
- Collection point address/hours, pricing, support contacts, policies, domain, logo: see spec section 14. Nothing is invented; placeholders say "to be confirmed".
- Do not call the site live or payment-enabled until credentials, policies and end-to-end tests are done.
