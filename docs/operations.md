# FutureMe AI operations guide

[Back to the project](../README.md)

## Cloud staging

The new deployment target is one Linux host with Docker Compose, an encrypted persistent disk and an operator-controlled DNS name. The included configuration is for private staging. Restrict access at the network edge during evaluation. No host, certificate, merchant account or model credits are included.

### Launch and verify

1. Start with a clean database and a fresh checkout of the project. Keep the hidden files, including `.dockerignore` and `.github/workflows/verify.yml`. Point the staging hostname to your host. Allow web traffic through Caddy only. Keep port 8765 private.
2. Set `DOMAIN` in the deployment environment to your hostname without a scheme, path or trailing slash. Replace the reserved example below. Keep keys in the host secret manager and out of Git, images, logs and browser forms.
3. Run these commands from the project root. The build compiles the TypeScript source. Only the compiled service is copied to the runtime image.

```sh
export DOMAIN=planner.example.com
docker compose config --quiet
docker compose build --pull
docker compose up -d --wait
docker compose ps
curl --fail "https://$DOMAIN/healthz"
```

The expected response is `{"ok":true}`. The app checks its configured host and browser origin, sets Secure session cookies in HTTPS mode and checks database availability. Caddy terminates TLS. The Compose service sets `FUTUREME_ORIGIN` from DOMAIN and stores the database in the records volume at `/data/futureme.sqlite`. Run exactly one app replica. Never reuse a local sandbox database for staging or live accounts.

4. Register a fictional account, save a comparison, record a review, restart the service with `docker compose restart app`, sign back in and check the review. Confirm sign-out and export. Verify the actual certificate and check that the application port is unreachable from outside the private network.
5. Before upgrades stop writes, take an encrypted snapshot of the entire records volume, and test restoring it on a separate isolated host. Keep a previous working image and a matching database snapshot for rollback. Avoid `docker compose down -v`, which removes named volumes.

### Stripe Checkout

The optional card checkout offers **৳299 for 30 days** as a single payment. This matches the pilot price. Confirm the amount, merchant eligibility, settlement currency, tax handling and refund terms before enabling live mode. There is no automatic renewal. Test and live payment records are separate.

1. Leave both Stripe variables empty to disable checkout. For staging, inject a test-mode `STRIPE_SECRET_KEY` and a matching endpoint-specific `STRIPE_WEBHOOK_SECRET`. The service refuses an incomplete pair. Use a dedicated endpoint for the account.
2. Configure the HTTPS destination `/v1/stripe/webhook` for snapshot events `payment_intent.succeeded`, `charge.refunded` and `charge.dispute.created`. Preserve the original JSON and Stripe-Signature header. Keep the host clock synchronized. The five-minute signature tolerance applies to delivery time.
3. Recreate the app container after changing secrets. Sign in and choose **My decisions → Plus → Stripe test checkout**. The server creates a one-hour Checkout Session with a server-controlled amount, opaque order ID and idempotency key. No card fields are handled by FutureMe.
4. Verify on the merchant dashboard that the payment completed and the webhook received a 2xx response. Reopen My decisions. The return URL cannot grant access. The server checks the signed event, mode, payment status, amount, currency and order. Duplicate delivery cannot extend access. Refunds, including partial refunds, and opened disputes revoke the entire associated pass. A later success replay cannot restore it. Dispute resolution and partial refund exceptions require operator review.
5. Test cancellation, refund, redelivery and expiry in staging. Reconcile payment IDs with the database and investigate missing orders before any cutover. There is no automated reconciliation worker. Use a separate database and live keys only after acceptance and merchant approval. No live payment has been taken.

### OpenAI diagnostic

Set `OPENAI_MODEL` to an authorized model with strict structured output support and `OPENAI_API_KEY` to a restricted server-side credential. Apply a provider budget before running `docker compose exec app node FutureMe.cjs check-ai`. This command sends one synthetic request that may incur a charge. Success prints **Validated provider response**. A failure exits with a nonzero code without printing user data or credentials.

For an end-to-end check, use an eligible account with a saved comparison and explicit AI consent. Review the preview before sending. Confirm the generated selection fits the chosen path and available minutes. Withdraw consent and verify fallback. The diagnostic does not exercise user consent or billing. The local Windows sandbox rejects a configured OpenAI key.

### Release checks

The GitHub workflow runs on Windows and Ubuntu after a push to main, pull request or manual dispatch. Both jobs run TypeScript, Node.js, Rust, Python and dependency-free build checks. Linux additionally verifies English and Bangla Chromium flows at multiple viewport sizes, short synthetic load and isolated Docker container readiness. The Windows job starts the downloadable launcher with `--headless` against a temporary database and checks service readiness without opening a desktop browser. Inspect both jobs for the exact revision before release. The workflow needs no provider keys and uses synthetic data. A green workflow does not verify interactive desktop browser launch, public TLS, live provider calls, live payments or recovery on the target host.

Before a public launch, address the single-host failure mode, centralized rate limits, account recovery and MFA, operator permissions, encrypted backups, monitoring, incident handling, retention and payment reconciliation. Arrange security and privacy review and load-test the chosen deployment. The current process-wide authentication throttle is shared across users.

## Local configuration

Without FUTUREME_ORIGIN the compiled server binds to 127.0.0.1. Keep this release on a single trusted computer and use fictional test data.

| Setting | Default | Purpose |
| --- | --- | --- |
| `PORT` | 8765 | Local HTTP port. With `--open`, a busy port triggers selection of another available port. |
| `FUTUREME_DB` | `private/pilot.sqlite` | Override with an absolute file path to reuse an existing local database. |
| `OPENAI_API_KEY` | Unset | Server-only credential for optional coaching. |
| `OPENAI_MODEL` | Unset | Provider model supporting the required structured response. |

Environment variables must be in the launching process. The service does not load a local environment file. The default database sits one folder above `dist` under `private`, or in a `private` folder beside a standalone server. Stop the previous process and back up its private folder before switching databases. Keep all database files together. Restore to a separate test location before trusting a backup.

## Data boundaries

- This is a single-machine development pilot. It binds to 127.0.0.1. Keep the database in private/pilot.sqlite outside public. The database contains unencrypted planning data. Anyone with file access can read it. Do not put it on a public server or use sensitive real data.
- The first account save requires a preview. Comparisons use one shared engine on the browser and server. The server rejects client result fields and computes both cases. The owner and parent form a compound foreign key. Updates to run rows are rejected. Each saved plan has a revision for conflict detection. A stale edit gets HTTP 409.
- Local sign-in uses a salted scrypt verifier, short-lived HttpOnly SameSite cookies and server-held sessions. Session lifetime is one hour. There is no email recovery or staff access console. Use an isolated browser profile for this local pilot. Sign out after each session.
- **My decisions** provides JSON export, reminders, opt-in counters, AI consent and reauthenticated deletion. Activity counters refer to signed-in saves, plans and reviews only. The app stores no chat transcript. Reminders appear inside My decisions while the server is running. They do not send email or SMS. The worker checks for jobs every 15 seconds, leases each job, checks consent, retries failed delivery and quarantines it after five failures.
- Account deletion revokes sessions immediately. Leave the server running for another worker cycle so it can remove records. It cannot erase exported files or copies of the database. No automated backup service is configured.
- Sessions, personal information, API keys and local databases are excluded from the release package.

## Billing and coaching

The Windows launcher starts **test billing**. Select **My decisions → Plus** to simulate a ৳299 payment, a cancellation or a refund. In the Windows simulation no provider, card, automatic renewal or real charge is involved. Test receipts are labeled. Cancellation preserves the remaining test period. Refund ends test access. Server logic checks the signature of internal simulated events and stores each event ID once. The 30-day test entitlement is a local demonstration. Never connect this simulated checkout to a paying audience.

The free tier saves one decision with a plan for each path. Plus adds multiple decisions, linked copies, CSV comparison downloads and a ceiling of 20 AI requests per UTC calendar month. Requests can count even when the provider fails. There is no real monetary cost ledger. Keep real API credentials out of test billing environments.

Guided replies work offline in English and Bangla. The optional server adapter requires OPENAI_API_KEY and OPENAI_MODEL in the server process environment. Use only a server-side credential in an isolated, authorized environment with provider spending controls. No keys are bundled or read from a browser form. Consent and preview are both required. The provider receives the approved goal, path, language, time budget, intent and selected cash differences. It chooses among curated phrases, task dates and minutes. Unknown values or a timeout trigger the local template. Only the user can apply a task. Review the proposed week’s total before saving. No live provider run has been verified.

## API

Use the same origin. Mutations require JSON and the `X-FutureMe: 1` header. Private routes require a live session. Failed responses include a request ID that can be recorded without copying personal inputs.

| Method and path | Purpose |
| --- | --- |
| `POST /v1/register`, `POST /v1/login` | Supply `name` and `password` to create a session. |
| `GET /v1/me`, `POST /v1/logout` | Inspect current access or end the session. |
| `POST /v1/runs` | Save [example-shaped input](../examples/example.json) with a UUID `Idempotency-Key`. Optional `X-Parent` identifies an owned comparison. |
| `GET /v1/runs/{id}` | Read the saved comparison. |
| `POST /v1/runs/{id}/plans` | Create a path plan with its tasks and any completed guest reviews. |
| `PATCH /v1/plans/{id}` | Send tasks with the current revision to avoid overwriting newer changes. |
| `POST /v1/plans/{id}/checkpoints` | Submit a review with the current revision. |
| `POST /v1/consent` | Grant or withdraw a permission. |
| `POST /v1/runs/{id}/reflections` | Request an eligible, consented reflection. |
| `GET /v1/export` | Export the current account as JSON. |
| `DELETE /v1/me` | Reauthenticate with the passphrase and queue account erasure. |

An identical save retry within 24 hours returns the original creation result. Reusing a key with changed inputs returns HTTP 409. On a revision conflict, reload the plan and reconcile changes before resubmitting.

## Operator-only seat commands

These commands require local database access. Run them against fictional test accounts only. They do not expose a web admin interface.

    node dist/FutureMe.cjs org createOrg demo-college 50
    node dist/FutureMe.cjs org grant demo-college demo-user
    node dist/FutureMe.cjs org report demo-college
    node dist/FutureMe.cjs org revoke demo-college demo-user

Reports show seat occupancy and opted-in counts in bands. Cohorts under ten and counts with fewer than five contributors or noncontributors are suppressed. No notes, balances, names or custom filters are exposed by the report. Institutional sign-in and multi-admin enforcement remain outside this local pilot.

## Before a real launch

This local TypeScript build runs on Node.js and SQLite. Hosted access, device sync, institutional SSO, staff MFA and live payments remain outside this build.

Use a separate staging environment with a managed identity provider, TLS, encrypted storage, tenant isolation, staff MFA and audited roles. Verify real payment provider eligibility and currency, checkout, signed callbacks, cancellation, refunds and receipts in its sandbox. Verify AI pricing and limits before connecting paid keys. Require independent bilingual review, a privacy and security assessment, accessibility testing, an isolated backup restoration and a rollback exercise. Do not invite real participants until those controls have been verified.
