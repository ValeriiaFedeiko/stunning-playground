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

The repository includes [a Render Blueprint](../render.yaml) for the existing
`stunning-playground` Docker service and [public environment settings](public.env.example).
Apply the Blueprint to the existing service, or copy those settings into its
Environment panel. Confirm repository `ValeriiaFedeiko/stunning-playground`, branch
`main`, Dockerfile `./playground/Dockerfile`, and the actual service hostname.
Committing a Blueprint does not automatically attach it to an existing service.
The manifest retains an existing service's compute plan; review resource settings
before creating a new service. See [Render's Blueprint reference](https://render.com/docs/blueprint-spec).

The Blueprint deploys commits automatically. Pages waits for passing repository
tests and the matching public backend revision. Do not configure Render to wait
for every GitHub check: the Pages readiness check itself waits for Render.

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

The public health endpoint reports availability, access mode and release revision.
`revision` uses Render's `RENDER_GIT_COMMIT`, or `RELEASE_REVISION` for other hosts,
with `development` as the local fallback. See [Render's default environment variables](https://render.com/docs/environment-variables).
Private-mode Connection verifies the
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

## Publish the public entry on GitHub Pages

1. Apply the public Render settings above and deploy the reviewed commit first.
2. Check `/api/health`: require `ready: true`, `access: "public"`,
   `authentication: false`, `ai: false`, and `revision` equal to that full commit SHA.
3. In GitHub Settings / Pages, select GitHub Actions as the publishing source.
4. After **Playwright tests** succeeds for a push to `main`, **Publish playground
   interface** automatically checks that same revision on Render before publishing.
   Manual dispatch from `main` is also available for retrying publication.
5. Open https://valeriiafedeiko.github.io/stunning-playground/ in a fresh browser.
   It redirects to Render, where the UI creates a visitor session without a token.

Pages publishes only `playground/pages`: a fixed redirect with a fallback link and
`release.json` recording the published revision. The actual UI stays in
`playground/public`, served by Render on the API's origin. Stored backend
preferences and URL parameters are not forwarded. If changing the canonical
hostname, update the landing page, deployment checker, Render settings, and tests
together. Cross-origin public execution through Pages is unsupported.

The readiness check makes at most 36 requests, each with a 15-second timeout and
five seconds between attempts (under 12 minutes total). Private mode, missing
revision metadata, a different deployed commit, redirects, and unavailable
health all block publication. If a build takes longer, rerun publication after
Render finishes. No visitor sessions or jobs are created by this gate.

To check the release manually in PowerShell, set `EXPECTED_REVISION` to the full
deployed commit SHA and run `npm run check:deployment`. This uses the fixed public
backend URL and needs no token. Check the live Pages `release.json` and backend
health revision after publication. Existing artifacts remain in place if the
gate fails; workflow success alone is not evidence of completed browser workflows.

Before rollout, verify HTTPS cookie attributes and the proxy in a preview, then
smoke-test all four workflows and two independent visitor sessions. Keep quota
and capacity automation on isolated local/preview services. Rollback may switch
the backend to private mode, but that restores token requirements; use an
availability landing page if public access is temporarily withdrawn.

## Verify

```sh
npm run typecheck
npm run test:deployment
npm run test:visitors
npm run test:playground
```

Integration tests start a separate local backend on port 4174, with model analysis
disabled. They exercise the UI, repair versus regression behavior, actual artifacts,
input validation, cross-origin protection, and mobile layout. Existing documentation
site tests remain available through `npm test`.
