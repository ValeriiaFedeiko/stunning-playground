import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
const say = text => process.send?.({ text });
let runningBrowser;
async function cancel() { await runningBrowser?.close().catch(() => {}); process.exit(0); }
process.on('message', message => { if (message.cancel) void cancel(); });
process.on('SIGTERM', cancel);
function source(target, variant, task, healed = false) {
  const locator = healed ? "page.getByTestId('add-task')" : "page.getByRole('button', { name: 'Add task', exact: true })";
  return `import { test, expect } from '@playwright/test';\n\ntest('add and complete a task', async ({ page }) => {\n  await page.goto(${JSON.stringify(`${target}?variant=${variant}`)});\n  await page.getByLabel('New task').fill(${JSON.stringify(task)});\n  await ${locator}.click();\n  const item = page.getByRole('listitem').filter({ hasText: ${JSON.stringify(task)} });\n  await expect(item).toBeVisible();\n  await item.getByRole('checkbox').check();\n  await expect(item.getByRole('checkbox')).toBeChecked();\n});\n`;
}
process.once('message', async options => {
  let browser, context, page;
  const { mode, variant, task, target, directory } = options;
  const result = { outcome: 'passed', engine: options.ai ? 'Playwright + AI analysis' : 'Playwright + predefined workflow', plan: '', code: source(target, variant, task), diagnosis: '', diff: '', checks: [] };
  try {
    await mkdir(directory, { recursive: true });
    browser = await chromium.launch({ headless: true });
    runningBrowser = browser;
    context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    page = await context.newPage(); page.setDefaultTimeout(3500);
    await page.goto(`${target}?variant=${variant}`);
    say('Browser opened the demo application');
    const snapshot = await page.locator('main').ariaSnapshot();
    result.plan = `# Add and complete a task\n\nObserved with Chromium:\n${snapshot}\n\nAcceptance criteria (independent of current app behavior):\n1. Enter ${JSON.stringify(task)} in New task.\n2. Activate Add task; the task appears in the list.\n3. Complete the task; its checkbox is checked.\n\nEach execution starts with an empty list. Variant: ${variant}.`;
    say('Planner inspected the live page and recorded acceptance criteria');
    if (mode !== 'plan') {
      const label = await page.getByTestId('add-task').innerText();
      say(`Generator prepared a TypeScript test. Observed button: ${label}`);
      if (mode === 'run' || mode === 'heal') {
        await page.getByLabel('New task').fill(task); result.checks.push('Input filled'); say('Entered the task in the browser');
        try {
          await page.getByRole('button', { name: 'Add task', exact: true }).click();
        } catch (err) {
          if (variant !== 'renamed') throw err;
          result.diagnosis = 'Locator drift: the button is now named Create task; its explicit add-task contract still identifies the same action.';
          say(result.diagnosis);
          if (mode !== 'heal') throw Error('Expected Add task button was not found. Select Heal to verify a locator repair.');
          result.diff = "- page.getByRole('button', { name: 'Add task', exact: true })\n+ page.getByTestId('add-task')";
          result.code = source(target, variant, task, true);
          await page.getByTestId('add-task').click(); say('Applied locator repair in this isolated run; verifying original assertions');
        }
        const item = page.getByRole('listitem').filter({ hasText: task });
        await expect(item).toBeVisible({ timeout: 3500 }); result.checks.push('Task is visible'); say('PASS · task appeared');
        await item.getByRole('checkbox').check();
        await expect(item.getByRole('checkbox')).toBeChecked(); result.checks.push('Task completed'); say('PASS · task checkbox is checked');
        if (result.diff) result.outcome = 'repaired';
      } else result.outcome = 'generated';
    } else result.outcome = 'planned';
  } catch (err) {
    result.outcome = 'failed';
    result.diagnosis ||= options.variant === 'broken' ? 'Application defect: Add task did not create a task. The expected behavior is unchanged. No assertion was weakened and no test was skipped.' : err.message;
    say(result.diagnosis);
  } finally {
    if (page) await page.screenshot({ path: path.join(directory, 'screenshot.png') }).catch(() => {});
    if (context) await context.tracing.stop({ path: path.join(directory, 'trace.zip') }).catch(() => {});
    await browser?.close();
  }
  if (options.ai && page) {
    say('Requesting model analysis using the repository SDET skill');
    try {
      const skill = await readFile(new URL('../.agents/skills/sdet-playwright/SKILL.md', import.meta.url), 'utf8');
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: process.env.OPENAI_MODEL, store: false, max_output_tokens: 1800, instructions: `${skill}\nAnalyze supplied browser evidence for the selected workflow. Do not claim to execute tools. Return a concise plan, diagnosis, or suggested code repair as appropriate. Preserve acceptance criteria.`, input: JSON.stringify({ mode, result }) }), signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw Error(`Model service returned HTTP ${response.status}`);
      const data = await response.json();
      result.analysis = data.output?.flatMap(item => item.content || []).filter(item => item.type === 'output_text').map(item => item.text).join('\n');
      if (!result.analysis) throw Error('Model returned no text');
      say('AI analysis available; suggestions are not executed automatically');
    } catch (err) { result.analysis = `AI analysis unavailable: ${err.message}`; say(result.analysis); }
  }
  await writeFile(path.join(directory, 'test.spec.ts'), result.code);
  await writeFile(path.join(directory, 'report.json'), JSON.stringify(result, null, 2));
  process.send?.({ text: 'Artifacts saved', result });
  process.disconnect();
});
