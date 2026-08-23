import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'fs';

const axeSource = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

async function scan(label) {
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async (tags) => {
    return await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
  }, TAGS);
  return { label, url: page.url(), violations: results.violations, passes: results.passes.length, incomplete: results.incomplete };
}

const allResults = [];

await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
allResults.push(await scan('task-list'));

await page.getByText('DAG Graph', { exact: true }).click();
await page.waitForTimeout(500);
allResults.push(await scan('dag-graph'));

await page.getByText('extract_orders', { exact: true }).click();
await page.waitForTimeout(500);
allResults.push(await scan('retry-history-modal (opened from task list)'));

await page.keyboard.press('Escape').catch(() => {});
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await page.evaluate(() => {
  document.querySelectorAll('.filter-trigger').forEach((el) => el.click());
});
await page.waitForTimeout(300);
allResults.push(await scan('task-list-with-filter-open'));

writeFileSync(process.argv[2] || 'audit-before.json', JSON.stringify(allResults, null, 2));

const impactCounts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
const seenRuleIds = new Set();
let totalViolationInstances = 0;
for (const r of allResults) {
  for (const v of r.violations) {
    impactCounts[v.impact] = (impactCounts[v.impact] || 0) + v.nodes.length;
    totalViolationInstances += v.nodes.length;
    seenRuleIds.add(v.id);
  }
}
console.log('=== SUMMARY ===');
console.log('Distinct rules violated:', seenRuleIds.size, [...seenRuleIds].join(', '));
console.log('Total violation instances (across all scanned states):', totalViolationInstances);
console.log('By impact:', JSON.stringify(impactCounts));
for (const r of allResults) {
  console.log(`-- ${r.label}: ${r.violations.length} rules violated, ${r.violations.reduce((a, v) => a + v.nodes.length, 0)} instances`);
}

await browser.close();
