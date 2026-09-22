# Fix token prompts on the deployed playground

Status: implemented locally; production configuration and publication pending.
Reviewed: 2026-09-22. Remote main and local HEAD both resolve to
`9692b561a6c57688761fbc193496819996a264ea`. Public visitor support is in
`a036f5e`. This plan supplements `public-access.plan.md` with deployment findings.

## Implementation record

- Added `playground/pages/index.html` with a fixed Render redirect and a fallback
  link. Browser storage, query strings, and fragments are not forwarded.
- Added `render.yaml` and `playground/public.env.example` for explicit public
  hosting. Render deploys commits; the Pages workflow waits for successful main
  branch tests and the matching public backend revision, avoiding a circular
  dependency between Render and the publication check. Manual publication runs
  the repository checks before checking backend readiness.
- Added backend health revision metadata, a bounded read-only deployment gate,
  gate regression tests, and a Pages release manifest generated at publication.
- Added public browser coverage for fresh/saved-backend redirects, a JavaScript-
  disabled fallback, every workflow outcome, downloadable artifacts, and health
  revision precedence. Production navigation is redirected to an isolated local
  server in tests; no production sessions or jobs are created.
- Separated playground test output from the documentation suite after concurrent
  verification exposed deletion of the other suite's active trace files.
- Updated deployment and recovery documentation. Production Render settings,
  HTTPS/proxy smoke checks, and Pages publication have not been performed from
  this workspace; no Render management connection is available.

Verification completed locally: TypeScript checking, 3 deployment-gate unit
tests, 4 visitor unit tests, all 25 Chromium playground checks, all 8 Firefox
public checks, all 8 WebKit public checks, and 9 documentation browser checks.
Initial failures exposed shared trace output and WebKit's unsupported mocked
HTTP redirect. Both were corrected; the affected Chromium capacity/public checks
and all six browser entry scenarios were rerun successfully. YAML parsing and
`git diff --check` passed. GitHub Actions execution, Render Blueprint application,
and production HTTPS/proxy behavior remain unverified.

## Evidence and diagnosis

| Finding | Evidence | Impact |
| --- | --- | --- |
| Confirmed: the served Pages frontend lacks public visitor support | GET `https://valeriiafedeiko.github.io/stunning-playground/app.js` returned 200; script has token-based `connect()` but no `publicAccess`, visitor-session POST, or public bootstrap | The live site still presents the old connection flow despite updated remote source |
| Confirmed: pushes do not publish Pages | `.github/workflows/pages.yml` only uses `workflow_dispatch` | A successful push or test workflow does not update the public UI |
| Confirmed: republishing the current app alone is insufficient | `playground/public/app.js:2`, `:72`, `:208` and `playground/server.mjs:95` | Current public sessions require UI and API on the backend origin; Pages cannot host this public execution flow |
| Confirmed: public hosting is not selected by repository defaults | `.env.example` selects private; `server.mjs:13` defaults to private; Dockerfile sets only HOST and PORT; no Render manifest exists | Deploying updated code does not itself enable public access |
| Unknown: deployed Render version and mode | GET `https://stunning-playground.onrender.com/api/health` timed out after 25 seconds | Cannot confirm whether the backend is old, private, starting, or otherwise unavailable; timeout does not establish its cause |
| Confirmed: CI tests local services only | `.github/workflows/playwright.yml` runs repository suites; playground configuration starts local servers | Green CI does not prove the published assets or runtime settings are current |

No Render dashboard settings, deployment logs, or private environment values were
available. No credentials were read and no live jobs were submitted. Browser
suites were not run during this analysis.

## Intended result

A visitor following the existing GitHub Pages link reaches the Render-hosted
playground and can use Planner, Generator, Runner, and Healer without supplying
a token. UI and API share one HTTPS origin. Existing visitor ownership, quotas,
retention, and private-mode authentication remain enforced. Paid AI analysis
remains outside anonymous access.

## Implementation and rollout sequence

1. **Establish the actual backend deployment.** Inspect the existing Render
   service's connected repository, branch, deployed commit, Dockerfile path or
   native start command, and access-mode settings. Confirm whether its hostname
   is the documented one. Retry health with a bounded cold-start allowance and
   inspect service logs if it remains unavailable. Record the deployed revision
   without exposing environment secrets. Target the reviewed release commit
   containing the public-session implementation and subsequent fix.

2. **Make public runtime configuration explicit.** Configure the existing service:

   ```dotenv
   HOST=0.0.0.0
   PLAYGROUND_ACCESS=public
   PUBLIC_ORIGIN=https://stunning-playground.onrender.com
   TRUST_RENDER_PROXY=true
   VISITOR_SESSION_MS=86400000
   RESULT_RETENTION_MS=3600000
   ```

   Use the actual canonical service origin if different. Keep one instance and
   the service-assigned PORT. A leftover PLAYGROUND_TOKEN does not authorize
   public requests; removing it alone does not enable public mode. Document the
   settings in a dedicated public deployment example and, if the existing
   service supports management that way, a Render manifest. Adding a manifest
   must be accompanied by applying it to the existing service; committing it
   alone is not a deployment. Retain private defaults for private deployments.

3. **Fix the Pages entry point.** Publish a small dedicated Pages landing page
   that redirects to the fixed HTTPS public backend origin and includes a visible
   fallback link. Do not publish the private connection UI as the public entry
   point. Do not forward stored backend preferences, query credentials, or tokens.
   Keep `playground/public` as the actual UI served by Render. Update
   `.github/workflows/pages.yml` to upload the landing artifact instead, and
   update repository links and deployment instructions. This completes the
   same-origin design already chosen in `public-access.plan.md`.

4. **Make releases traceable.** Record a nonsecret release revision in deployment
   artifacts and backend health metadata, with a local-development fallback.
   Ensure Pages publishing checks out the intended release. Keep manual publish
   available; if enabling automatic publishing on main, gate it on successful
   relevant checks and public backend readiness. Add a bounded read-only check
   requiring health to report `ready: true`, `access: "public"`,
   `authentication: false`, and `ai: false` before publishing the public entry
   point. Report deployment failure clearly when these conditions are absent.

5. **Extend regression coverage before rollout.** Add an entry-point test for
   the staged Pages landing artifact, including a browser with an obsolete saved
   backend preference. Extend public-session tests to execute all four workflows
   and verify outcomes and artifacts. Preserve private auth tests and negative
   public access tests. Run:

   ```powershell
   npm run typecheck
   npm run test:visitors
   npm run test:playground
   npm test
   ```

   Include Chromium, Firefox, and WebKit public coverage. Exercise HTTPS cookie
   and reverse-proxy behavior on a preview service; local HTTP tests cannot
   establish that evidence. Keep automated quota/capacity runs on isolated test
   services, not production.

6. **Deploy backend first, then Pages.** Verify the backend revision and public
   health response; verify the preview visitor flow; publish the Pages landing
   page from the reviewed release. Check the served artifact rather than relying
   solely on workflow success. Perform a small release smoke check on the real
   public entry point and record the deployed revisions and results.

## Acceptance checks

- Fresh browser follows the existing Pages URL and reaches the canonical Render
  origin without entering a backend URL or token.
- An existing browser with an old localStorage backend follows the same flow.
- Public health advertises the expected mode and deployed revision; private or
  unreachable health fails the release check rather than being called ready.
- UI shows visitor session readiness and hides Connection/token controls; HTTPS
  session cookies have Secure, HttpOnly, and SameSite=Lax attributes.
- Planner healthy produces a plan; Generator healthy produces downloadable code;
  Runner healthy passes; Runner renamed fails; Healer renamed repairs; Healer
  broken retains the application failure. These are expected workflow outcomes,
  not a requirement that every demo variant pass.
- Progress, screenshots, traces, reports, refresh restoration, cancellation,
  visitor isolation, expiry, and 35-run quotas retain their current contracts.
- Public execution uses the visitor cookie without a bearer header. Missing or
  invalid sessions remain rejected; anonymous AI remains rejected.
- An unavailable backend produces a useful availability state without requesting
  a token as a workaround. Private-mode authentication tests still pass.

## Recovery and remaining uncertainty

If rollout fails, stop publication or serve an availability landing page while
restoring the backend. Private mode with a valid token is an operational fallback,
but it does not satisfy this public-access requirement. Redeployment resets the
current in-memory sessions and temporary results.

The confirmed immediate problem is stale Pages JavaScript plus an incompatible
Pages entry point. Render's active mode and revision still require direct service
inspection or a successful health response before claiming the complete root
cause or a successful fix.
