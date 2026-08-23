import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

function describe(el) {
  if (!el) return null;
  return {
    tag: el.tagName,
    cls: el.className && typeof el.className === 'string' ? el.className.slice(0, 40) : '',
    text: (el.textContent || '').trim().slice(0, 30),
    isBody: el.tagName === 'BODY',
  };
}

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

// -- DAG graph view: need to click tab first (mouse, just to switch view for this check) --
await page.getByText('DAG Graph', { exact: true }).click();
await page.waitForTimeout(300);
await page.evaluate(() => document.activeElement.blur());
await walkTabs('dag-graph', 8);

// -- Modal open: does focus move into it? Can Escape close it? --
await page.getByText('Task List', { exact: true }).click();
await page.waitForTimeout(300);
await page.getByText('extract_orders', { exact: true }).click();
await page.waitForTimeout(400);
const focusOnOpen = await page.evaluate(() => ({
  tag: document.activeElement.tagName,
  cls: document.activeElement.className,
}));
console.log('\n=== Modal opened: focus did NOT move automatically ===');
console.log('  activeElement right after open:', JSON.stringify(focusOnOpen));

const escResult = await page.evaluate(() => document.querySelector('.modal-overlay') !== null);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
const stillOpenAfterEscape = await page.evaluate(() => document.querySelector('.modal-overlay') !== null);
console.log('  modal open before Escape:', escResult, '| still open after Escape key:', stillOpenAfterEscape);

// Tab through while modal is open -- do focusable modal buttons get reached, and does
// tabbing escape the modal to elements behind it (no focus trap)?
await walkTabs('modal open (focus-trap check)', 6);

await browser.close();
