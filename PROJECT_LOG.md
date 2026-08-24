# Project Log

## Day 1 — Audit

Started from the dashboard in the workflow orchestration engine project, which turned out to be a much thinner starting point than expected: a single static HTML page that polls a JSON endpoint and renders read-only divs, with no retry button, no filters, and no interactive DAG graph. Rather than audit that (which would have produced a thin, not-very-instructive baseline), I first built out the dashboard the project was always meant to have — a React frontend with a task list (filterable, with a manual retry action per task), a DAG graph view, and a retry-history modal — wired to the existing FastAPI backend, which I extended with a retry endpoint and a state-history table so the modal has real data to show. That backend reuse is exactly what the plan banked on: the DAG/retry/state-management logic didn't change, only the API surface grew slightly.

Then ran the actual audit against that app: axe-core (engine injected via Playwright, since the `@axe-core/cli` binary couldn't download its own ChromeDriver in this network), Lighthouse, a scripted keyboard-only pass, an accessibility-tree-based screen-reader proxy, a computed contrast audit, and a semantic-HTML grep. Full writeup and numbers: [`AUDIT.md`](./AUDIT.md).

Headline baseline numbers:
- Lighthouse accessibility: 81/100
- axe-core: 12 violations (2 critical, 10 serious) across the task list, DAG graph, and modal
- 6 of 8 interactive control types completely unreachable by keyboard
- 5 of 13 checked color pairs fail AA contrast (status badges, mostly)
- 6 non-semantic interactive elements (`div`/`span`/SVG `<g>` standing in for buttons)
- Zero `aria-live` regions — status changes announce nothing

Day 2 fixes these in dependency order (semantic HTML → keyboard → ARIA → focus management → contrast), then re-runs the same tooling for the after-numbers.

## Day 2 — Fix

Fixed everything from Day 1 in the order the plan laid out. Sidebar tabs, the task-name link, and the "Retry" action became real `<button>`s; the status filter became a native `<select>`; the task list became a real `<table>` with headers; the main content area got a `<main>` landmark and a skip link. The DAG's SVG nodes got `role="button"` + `tabIndex` + `onKeyDown` for Enter/Space, since SVG doesn't get keyboard behavior for free. Added an `aria-live="polite"` region that announces real task status transitions. Installed `focus-trap-react` for the modal instead of hand-rolling focus management, and gave it a proper `role="dialog"`/`aria-modal`/`aria-labelledby` plus labeled icon buttons. Swapped the badge/button colors that failed contrast for ones verified against the real formula before applying them.

Hit one real bug worth remembering: the first modal implementation conditionally *mounted* the focus trap only while open, which works in production but not in development — React's `StrictMode` double-invokes mount lifecycle on purpose to catch state bugs, and doing that to a freshly-activated focus trap immediately deactivates it, closing the modal right after it opens. Fixed by keeping the trap always mounted and toggling its `active` prop instead (hiding the dialog with `display:none` while inactive) — which is also the pattern the library is actually designed around.

Re-ran the identical Day 1 tooling against the fixed app. Full comparison in [`AUDIT.md`](./AUDIT.md):
- Lighthouse: 81 → **100/100**
- axe-core violations: 12 → **0**
- Keyboard-unreachable control types: 6 of 8 → **0 of 8**
- Contrast failures: 5 of 13 → **0 of 11**
- Non-semantic interactive elements: 6 → **0**
- `aria-live` regions: 0 → **1**

Day 3 adds automated regression coverage (jest-axe component tests, a Playwright keyboard-nav E2E test) wired into CI so none of this can silently regress.
