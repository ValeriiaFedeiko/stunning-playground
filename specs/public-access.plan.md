# Public access implementation plan

Status: implemented locally; production rollout still requires deploying the code
and enabling the public-mode settings documented in `playground/README.md`.

## Outcome and scope

A visitor opens https://stunning-playground.onrender.com/, selects Planner,
enters a task, and clicks Add task without supplying credentials. The site
automatically creates an anonymous browser session, displays progress, and shows
the completed plan. Each visitor can access only their own jobs and artifacts.
Visitors can reopen available results and download their artifacts, including
after reaching their execution limit. Allow 35 accepted workflow requests per
visitor session; the proposed session duration is 24 hours. The period and
per-visitor scope are planning assumptions for the requested 35-request limit.

First release: all four existing bounded demo workflows; no account
registration and no anonymous paid AI analysis. Planner still produces the demo's
predefined acceptance criteria using the entered task. General-purpose planning
from arbitrary instructions is a separate feature.

Use the Render origin for both UI and API. Cross-origin visitor sessions from
GitHub Pages are out of scope; link those visitors to the Render site. Keep the
existing private token mode for private deployments and an immediate rollback.

## Current repository findings

- `playground/server.mjs` requires a 24-character token for remote hosting and
  checks the same bearer token on every API endpoint except health.
- Jobs are stored in a process-local Map without owners. Anyone holding the
  shared token can access a known job ID, its events, artifacts, or cancellation.
- One worker runs at a time; four jobs may wait; execution is limited to 90 seconds.
- The global 50-job limit never expires until the server restarts. Artifacts are
  removed at startup, but there is no scheduled retention cleanup.
- `playground/public/app.js` gates execution behind connection verification.
  Credentials are currently entered manually and retained only in tab memory.
- Workers run only the bundled demo, with validated modes, variants and task text.
  Preserve this boundary; public access must not introduce arbitrary URLs or code.

## 1. Introduce explicit access modes and visitor sessions

- Add `PLAYGROUND_ACCESS=private|public`, defaulting to private. Local development
  retains its existing loopback behavior. Remote public mode must be explicit.
- Add a canonical `PUBLIC_ORIGIN` setting. Validate production HTTPS and compare
  browser write origins against this value rather than constructing an HTTP
  origin from the Host header behind Render's TLS proxy.
- In public mode, `POST /api/session` creates or reuses a server-side visitor
  session. Use a cryptographically random opaque credential, stored hashed on the
  server, in a host-only `Secure; HttpOnly; SameSite=Lax; Path=/` cookie. Permit a
  separate non-Secure development cookie only on loopback HTTP.
- Make session creation idempotent for an existing valid cookie. Enforce expiry
  server-side. Proposed initial lifetime: 24 hours absolute, with no extension
  through repeat session creation.
- `GET /api/session` reports current visitor capabilities, used/remaining request
  allowance and expiry, never the
  cookie credential. Health advertises access mode without exposing secrets.
- Require the configured same origin and JSON content type for cookie-authenticated
  writes, including session creation and cancellation; reject missing/untrusted
  browser write origins. Do not use CORS as an authentication mechanism.
- Keep private bearer authentication separate. Public mode should not introduce
  a shared-token bypass for reading every visitor's jobs.

## 2. Enforce ownership on every job operation

- Assign the authenticated session ID as an internal owner when accepting a job;
  never accept ownership from request data or expose credentials to the worker.
- Centralize ownership checks before status reads, event subscriptions, artifact
  downloads and cancellation. Return the same 404 for absent and other-owner jobs.
- Add `GET /api/jobs` to list only the current visitor's retained jobs so results
  can be reopened after refreshing the page. Apply ownership filtering server-side.
- Limit methods explicitly; do not let unrelated route shapes trigger cancellation.
- End event streams when their session expires. A reconnect must authenticate again.
- Keep browser storage isolated per worker. Pass only required environment values
  to workers; anonymous execution must not receive the model API key or shared token.

## 3. Bound capacity and clean up expired data

Proposed configurable starting limits, to tune against measured hosting capacity:

| Limit | Initial value |
| --- | --- |
| Running or queued jobs per visitor | 1 |
| Accepted jobs per visitor | 35 per session (proposed 24-hour lifetime) |
| Accepted jobs per client IP | 100 per hour |
| New sessions per client IP | 10 per hour |
| Global accepted jobs | 100 per hour |
| Concurrent workers / waiting jobs | 1 / 4 (existing) |
| Execution deadline | 90 seconds (existing) |
| Completed job and artifact retention | 1 hour |
| Maximum retained jobs | 50 (existing capacity, with eviction) |

- Count only accepted job-creation requests across all four workflows against
  the 35-request allowance. Validation failures and capacity rejections do not
  consume it; accepted jobs that fail or are cancelled still count. Keep this
  counter independent of retained jobs so cleanup does not restore the allowance.
- Reject the 36th job with 429 until the session expires. Result listing, status
  reads, progress streams, downloads and cancellation do not consume the workflow
  allowance and remain available when it is exhausted, subject to their separate
  resource limits. Shared IP/global capacity limits may temporarily delay a run
  even when the visitor has requests remaining.
- Enforce limits server-side with bounded, expiring counters and atomic admission
  within the single process. Return 429 and Retry-After with a useful UI message.
- Establish Render's trusted proxy/client-IP behavior before implementing IP limits;
  do not accept an arbitrary forwarded address supplied by a client. Shared-network
  visitors may share an IP allowance; session limits provide the finer boundary.
- Cookie clearing can create a new identity. IP and global limits must therefore
  apply independently of session creation. Add a challenge later if abuse warrants it.
- Periodically remove expired sessions, counters, terminal jobs and their artifact
  directories. At capacity, evict the oldest terminal job rather than requiring a
  restart. Never evict an active worker's data; close streams before deleting jobs.
- Reject anonymous `ai: true` on the backend even if model configuration exists.
- Bound request duration, session storage and stream counts as well as job counts.

## 4. Connect the public interface automatically

- In public mode, use the current origin and bootstrap the visitor session without
  a Connection dialog. Ignore any previously saved alternate backend for this flow.
- Enable Planner submission only after session readiness. Preserve entered text
  during cold starts, errors and rate limits; provide a visible retry action.
- Keep the existing Add task progress and completed Plan behavior. Show concise
  messages for queue capacity, cooldown, expiry and backend restart.
- On expiry, obtain a fresh session for future submissions; do not automatically
  replay a failed job POST, which could duplicate execution.
- Hide token and backend configuration from the public flow. Keep private-mode
  connection controls available on private deployments.
- Restore Session history from the owner-filtered job list after page refresh.
  Allow visitors to open their retained plan, test code and evidence and download
  artifacts. Explain that results are temporary (up to one hour, possibly removed
  earlier at global capacity or restart); do not promise permanent history.
- Display the remaining allowance, such as "12 of 35 requests remaining". At zero,
  disable new submissions and explain when the allowance resets, while keeping
  history, result tabs, downloads and cancellation accessible.

## 5. Verify before enabling public mode

Extend the existing isolated playground test setup with a public-mode server and
separate browser contexts. Do not create automated jobs on production.

- Fresh visitor completes Planner through Add task without entering a token.
- Two visitors cannot read, stream, download or cancel one another's jobs, even
  when the other job ID is known; own-job operations continue to work.
- Cookie attributes, valid reuse, expiration, forged credentials and rejected
  cross-origin writes behave as specified.
- Refresh preserves session identity; backend restart replaces an expired session
  gracefully without replaying work or restoring access to deleted jobs.
- Session creation, job admission and streams enforce their limits. Clearing
  cookies does not bypass the independent IP/global limits.
- Verify 35 accepted requests are allowed and the 36th is rejected. Invalid or
  rejected requests and result reads do not consume the allowance; cancelled or
  failed accepted jobs do. Concurrent submissions cannot exceed 35.
- At zero allowance, a visitor can still list, reopen and download their retained
  results, including after refresh. Listing must never reveal another owner's jobs.
- Cleanup does not reset the request counter; session expiry starts a new allowance
  without granting access to the previous session's results.
- Cleanup frees capacity beyond 50 sequential jobs, deletes expired artifacts,
  and leaves running work intact. Use configurable short lifetimes or controlled
  clocks for these tests rather than long sleeps.
- Anonymous AI requests are rejected; all four bounded workflows still function.
- Existing private authentication and local development tests continue to pass.
- Run TypeScript checking and playground Chromium tests; add public-flow coverage
  for Firefox and WebKit to check cookie/session behavior across browsers.

## 6. Roll out and observe

- Update `.env.example`, `playground/README.md` and deployment configuration with
  access modes, canonical origin, limits, retention and the rollback procedure.
- First release uses one Render instance with process-local state and temporary
  files. Sessions/results disappear on restart or redeploy. Do not scale to multiple
  instances until sessions, counters, ownership metadata and queue coordination
  use shared storage, and artifacts use suitable shared/object storage.
- Verify deployed HTTPS cookie and proxy behavior in a preview deployment, then
  perform a small concurrent-visitor capacity check against its actual resources.
- Deploy public mode only after the ownership and limit tests pass. Smoke-test
  two independent browser sessions and confirm a new visitor needs no token.
- Monitor queue depth, latency, failures, 429s, retained artifact size and worker
  memory; avoid logging task text, cookies, tokens or artifact contents.
- Rollback: switch to private mode with a valid shared token and redeploy. Existing
  public sessions then stop authorizing requests. Keep keys server-side throughout.

## Completion criteria

A fresh external visitor can prepare a plan without manual credentials, reopen
available results and download artifacts; the 35-request allowance blocks only
new executions once exhausted; another
visitor cannot access that work; quotas and cleanup keep repeated public use
bounded; private mode still works; and deployment behavior is documented and tested.

## Sources

- [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html):
  session cookie protections and server-side expiration.
- [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html):
  protection for cookie-authenticated writes.
- [Render deployments](https://render.com/docs/deploys): deployment lifecycle and
  ephemeral filesystem considerations.
