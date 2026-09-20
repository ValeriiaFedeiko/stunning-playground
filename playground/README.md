# Live Skill Playground

## Run locally

From the repository root, using the pinned Node version:

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open http://127.0.0.1:4173. The frontend is plain HTML, CSS, and JavaScript so it
can be served directly from GitHub Pages without a build or additional UI dependencies.

The backend uses real Chromium browsers. Each queued job gets a separate Node
worker and browser, with fresh storage. One worker runs at a time, with up to four
waiting jobs, a 90-second deadline, and storage for up to 50 recent jobs. Cancel stops the
worker and closes its browser. No arbitrary URLs or user-supplied code are executed.

Try **Runner / Healthy**, then **Runner / Renamed button**, then **Healer / Renamed
button**. **Healer / Broken action** should fail: repairing the test cannot fix
the application's missing functionality.

## What each workflow does

- Planner captures the actual page accessibility tree and combines it with the
  demo's predefined acceptance criteria. Select Planner, enter your task in the
  Task garden form, and click Add task (or press Enter) to prepare a plan. Progress
  appears in Activity and the completed result opens in Plan. The sidebar's
  Explore & plan button remains available too.
- Generator produces a runnable TypeScript test for those criteria. It does not
  claim that generating a test means the test passed.
- Runner performs the same interactions and Playwright assertions in a browser.
- Healer recognizes the demo's known locator drift, replaces the locator with an
  explicit test ID, and verifies the original assertions. It does not edit the repo.

These are bounded, predefined workflows, not autonomous AI agents. Optional AI
analysis reads the repository SDET skill and the collected results through the
OpenAI Responses API. It provides recommendations without executing model output.
General-purpose model-driven browser exploration and code execution are not implemented.

## Optional AI analysis

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` and `OPENAI_MODEL` to a model
available to your API account. `npm run dev` loads `.env`; restarting enables the
checkbox. Calls are billed to that account. Never place the model key in the UI.
The model receives only the skill and demo evidence, and requests use `store: false`.
Model errors remain visible separately from browser outcomes.

## Artifacts and limitations

Each job produces a screenshot, Playwright trace, generated test, and JSON report.
Download these from Evidence. Open a trace with `npx playwright show-trace trace.zip`.
Generated tests use the actual backend demo URL; keep that backend running when
executing a downloaded test. Job history lives in memory; artifacts live under
`playground/artifacts/<port>/`. Restart clears that port's previous artifacts.
Different local ports have separate artifacts.

Remote execution defaults to private mode with one shared access token. Public
visitor mode is available with the settings below. A worker process/browser is
not a separate security container; both modes execute only the bundled demo.

## Public visitor access on Render

Set these environment variables on the existing Render service and deploy the
updated code:

```dotenv
PLAYGROUND_ACCESS=public
PUBLIC_ORIGIN=https://stunning-playground.onrender.com
TRUST_RENDER_PROXY=true
VISITOR_SESSION_MS=86400000
RESULT_RETENTION_MS=3600000
```

Keep the service on **one instance**. Visitors open this Render URL directly;
the UI and API must share an origin. Public visitor sessions from GitHub Pages
are not supported. No shared token is needed and the public UI automatically
creates a secure, HttpOnly cookie session. Existing private backend preferences
in local storage are ignored on the public site.

Each visitor session may submit **35 accepted workflow runs across all four
skills over its 24-hour lifetime**. Accepted failures and cancellations count;
invalid/rejected submissions, result views and downloads do not. The remaining
allowance appears in the interface. At zero, new execution is disabled but owned
results can still be viewed and downloaded. Refresh restores available history
and resumes progress for an unfinished job. Anonymous AI analysis is disabled
on the server, even if model keys are configured.

Only the owning session can list/read jobs, subscribe to progress, cancel or
download artifacts. Session expiry removes access to that session's jobs. Results
are kept for up to one hour after completion, subject to earlier eviction when
the global 50-job storage cap is reached. Sessions, quotas and artifacts are
temporary: **restart or redeploy resets them**. Cookies are browser identities,
not verified people; clearing them can obtain a new identity within the additional
IP/global limits. Persistent accounts and storage are outside this demo's scope.

The server allows one outstanding job per visitor, one running worker and four
waiting jobs globally, ten new sessions per IP per hour, and 100 accepted jobs
per IP and globally per hour. These shared limits can temporarily delay a run
even when a visitor has allowance remaining. Rate-limit responses include
`Retry-After`. Session and IP counter storage and event streams are also bounded.

`TRUST_RENDER_PROXY=true` trusts `CF-Connecting-IP` only for a Render public web
service. [Render documents that its public proxy overwrites this header](https://render.com/articles/host-pocketbase-on-render).
Leave the option false for local or directly exposed servers; arbitrary forwarded
headers are then ignored. Verify the deployed proxy and cookie behavior in a
preview before public rollout.

Rollback: set `PLAYGROUND_ACCESS=private`, retain/set a 24+ character
`PLAYGROUND_TOKEN`, configure `ALLOWED_ORIGIN` for the frontend HTTPS origin,
and redeploy. Visitor cookies do not authorize private API access.

For local public testing, set `PLAYGROUND_ACCESS=public` and
`PUBLIC_ORIGIN=http://127.0.0.1:4173`, leaving `TRUST_RENDER_PROXY=false`.
Local HTTP uses a separate non-Secure cookie; production requires HTTPS.

## Connection status and diagnostics

The public health endpoint only confirms availability. Connection verifies the
token separately through `GET /api/session` before enabling execution. The header
distinguishes missing credentials, rejected credentials, blocked access, network
failures, and a verified connection. Reloading the page clears the in-memory token
and returns to **Sign-in required**. That state is informational, not a server error.

Connection errors stay visible above the workspace and inside the Connection
dialog. A 401 during execution invalidates the displayed connection status.
Render logs include JSON `api_response` records for rejected API requests and
successful session checks, with status and reason. These records exclude tokens,
request bodies, and query parameters. A browser-blocked CORS response can appear
as a network failure in the UI; check the server log for `origin_or_host_denied`.

## Deploy the backend with Docker

The image pins Playwright 1.57.0 to match the root test dependency in the lockfile.
Update the image tag together with runner upgrades.

```sh
docker build -f playground/Dockerfile -t skill-playground .
docker run --init --rm -p 4173:4173 --env-file .env skill-playground
```

For this deployment, set `HOST=0.0.0.0`, `PORT=4173`, a random 24+ character
`PLAYGROUND_TOKEN`, and `ALLOWED_ORIGIN=https://valeriiafedeiko.github.io` in `.env`.
Run behind an HTTPS reverse proxy or a container host's HTTPS endpoint. Do not
publish the model key. The image runs as `pwuser`; use the host's container resource
limits. Docker commands have not been verified in the current development machine,
which does not have Docker installed.

## Publish the interface on GitHub Pages

1. Push the reviewed changes to this repository.
2. In GitHub Settings / Pages, select GitHub Actions as the publishing source.
3. Run **Publish playground interface** from Actions.
4. Open the deployed site and choose **Connection**. Enter the HTTPS backend URL
   and backend token. The URL is stored in browser local storage; the token stays
   in memory and must be entered again after reload.

The workflow publishes only `playground/public`; no keys, server code, or artifacts
are included. It is manual to avoid publishing incomplete backend configuration.
The expected project URL is https://valeriiafedeiko.github.io/stunning-playground/.

## Verify

```sh
npm run typecheck
npm run test:visitors
npm run test:playground
```

Integration tests start a separate local backend on port 4174, with model analysis
disabled. They exercise the UI, repair versus regression behavior, actual artifacts,
input validation, cross-origin protection, and mobile layout. Existing documentation
site tests remain available through `npm test`.
