import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

async function walkTabs(label, n) {
  console.log(`\n=== Tab walk: ${label} ===`);
  const seen = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press('Tab');
    const el = await page.evaluateHandle(() => document.activeElement);
    const info = await el.evaluate((node) => ({
      tag: node.tagName,
      cls: typeof node.className === 'string' ? node.className.slice(0, 50) : '',
      text: (node.textContent || '').trim().slice(0, 30),
    }));
    seen.push(info);
    console.log(`  tab#${i + 1}: <${info.tag.toLowerCase()} class="${info.cls}"> "${info.text}"`);
  }
  return seen;
}

// -- Task list view --
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await walkTabs('task-list (fresh load)', 12);

// -- DAG graph view: need to click the tab first (mouse) just to switch view for this check --
await page.getByText('DAG Graph', { exact: true }).click();
await page.waitForTimeout(300);
await page.evaluate(() => document.activeElement.blur());
await walkTabs('dag-graph', 8);

// Does pressing Enter on a focused DAG node actually activate it (open the modal)?
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(100);
const focusedBeforeEnter = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
const dialogOpenedFromKeyboard = await page.locator('[role="dialog"]').isVisible();
console.log(`\n=== DAG node keyboard activation ===`);
console.log('  focused node before Enter:', focusedBeforeEnter);
console.log('  dialog visible after Enter:', dialogOpenedFromKeyboard);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// -- Modal: does focus move into it on open, and does Escape close it? --
await page.getByText('Task List', { exact: true }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'extract_orders' }).click();
await page.waitForTimeout(400);
const focusOnOpen = await page.evaluate(() => ({
  tag: document.activeElement.tagName,
  cls: document.activeElement.className,
}));
console.log('\n=== Modal open behavior ===');
console.log('  activeElement right after open:', JSON.stringify(focusOnOpen));

const dialogVisibleBeforeEscape = await page.locator('[role="dialog"]').isVisible();
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
const dialogVisibleAfterEscape = await page.locator('[role="dialog"]').isVisible();
const focusAfterEscape = await page.evaluate(() => document.activeElement.textContent);
console.log('  dialog visible before Escape:', dialogVisibleBeforeEscape, '| after Escape:', dialogVisibleAfterEscape);
console.log('  focus after Escape (should be the trigger that opened it):', focusAfterEscape);

// Re-open and check Tab stays trapped inside the dialog (no escape to elements behind it)
await page.getByRole('button', { name: 'extract_orders' }).click();
await page.waitForTimeout(300);
await walkTabs('modal open (focus-trap check -- should stay within close/retry buttons)', 6);

await browser.close();
