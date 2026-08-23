import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

async function roleName(selector) {
  const loc = page.locator(selector).first();
  const count = await loc.count();
  if (count === 0) return null;
  const role = await loc.evaluate((el) => {
    // Ask the browser's own computed role (same source screen readers use)
    return window.getComputedAccessibleRole ? window.getComputedAccessibleRole(el) : null;
  }).catch(() => null);
  const snapshot = await loc.ariaSnapshot().catch(() => null);
  return { role, snapshot };
}

await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);

console.log('--- task list controls ---');
for (const sel of ['.sidebar-item', '.filter-trigger', '.task-name-btn', '.retry-btn']) {
  const r = await roleName(sel);
  console.log(sel, '=>', JSON.stringify(r?.snapshot));
}

console.log('\n--- full task-list content aria snapshot ---');
console.log(await page.locator('.content').ariaSnapshot());

await page.getByText('DAG Graph', { exact: true }).click();
await page.waitForTimeout(300);
console.log('\n--- DAG graph aria snapshot ---');
console.log(await page.locator('.graph-wrap').ariaSnapshot());

await page.getByText('Task List', { exact: true }).click();
await page.waitForTimeout(300);
await page.getByText('extract_orders', { exact: true }).click();
await page.waitForTimeout(400);
console.log('\n--- modal aria snapshot ---');
console.log(await page.locator('.modal-panel').ariaSnapshot());

await browser.close();
