import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const publicOrigin = 'https://stunning-playground.onrender.com';

export function verifyHealth(health, revision) {
  if (!/^[a-f0-9]{40}$/.test(revision || '')) throw Error('Expected a full release commit SHA.');
  if (health?.ready !== true || health.access !== 'public' || health.authentication !== false || health.ai !== false) {
    throw Error('Backend is not ready for public visitors. Check PLAYGROUND_ACCESS=public and PUBLIC_ORIGIN on Render.');
  }
  if (health.revision !== revision) throw Error(`Backend release does not match ${revision}. Deploy that commit on Render first.`);
}

export async function checkDeployment(revision, { fetchHealth = () => fetch(`${publicOrigin}/api/health`, {
  signal: AbortSignal.timeout(15000), redirect: 'error', headers: { 'Cache-Control': 'no-cache' },
}), attempts = 36, pause = () => delay(5000), log = console.info } = {}) {
  if (!/^[a-f0-9]{40}$/.test(revision || '')) throw Error('Expected a full release commit SHA.');
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetchHealth();
      if (!response.ok) throw Error(`Backend health returned HTTP ${response.status}.`);
      verifyHealth(await response.json(), revision);
      log(`Public backend ready at release ${revision}.`);
      return;
    } catch (error) {
      log(`Readiness check ${attempt}/${attempts}: ${error.message}`);
      if (attempt === attempts) throw Error('Public deployment check failed; Pages was not published.', { cause: error });
      await pause();
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkDeployment(process.env.EXPECTED_REVISION);
}
