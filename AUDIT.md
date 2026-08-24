# Accessibility Audit

Date: 2026-08-23
Target: Workflow Dashboard, local build (`frontend/` + `backend/`), task-list view, DAG graph view, and retry-history modal.
Demo data: one seeded 8-task ETL-style workflow (`extract_orders`, `extract_inventory`, `transform_orders`, `transform_inventory`, `merge_datasets`, `validate_schema`, `load_warehouse`, `notify_downstream`) across 6 dependency levels.

This is the "before" baseline, captured before any accessibility fixes. Every number below comes from a tool run against the actual running app (backend on `:8080`, frontend dev server on `:3000`) — nothing here is estimated.

## Methodology note

The app is a single-page React app with two tab views (Task List, DAG Graph) plus a modal, not three separate URLs. A single `axe http://localhost:3000` run only sees whatever tab is active on load, so the automated scan below runs against three distinct DOM states instead: task list, DAG graph, and the retry-history modal open. Violation counts are de-duplicated by (rule, element) across those three states.

Tooling: `axe-core` 4.13.0 (engine injected into a Playwright-driven Chromium, rather than the `@axe-core/cli` binary — the CLI tries to download its own ChromeDriver at run time, which this network doesn't allow; using the `axe-core` engine directly against the same Chromium build sidesteps that and is the same mechanism `jest-axe`/`@axe-core/playwright` use), Lighthouse 13.4.1, Node 22.

For the screen-reader pass, no macOS/Windows GUI was available in this environment to run real VoiceOver/NVDA, so the accessible name and role of each control were pulled straight from Chromium's accessibility tree (the same data VoiceOver/NVDA read from) via Playwright's `ariaSnapshot()`. That tells us precisely what role and name get exposed to assistive tech. A live VoiceOver or NVDA pass is still worth doing by hand before the Day 2 fixes ship, as a sanity check — the accessibility-tree dump won't catch things like announcement timing or verbosity settings — but the role/name gaps it already found are unambiguous.

Scripts used are checked in under `frontend/scripts/` (`audit-axe.mjs`, `audit-keyboard.mjs`, `audit-a11y-tree.mjs`) and re-run for the Day 2 after-numbers so before/after are produced by identical tooling.

---

## 1. Automated scan — axe-core

Full results: [`audit-before.json`](./audit-before.json)

| Impact | Count |
|---|---|
| Critical | 2 |
| Serious | 10 |
| Moderate | 0 |
| Minor | 0 |
| **Total** | **12** |

3 distinct rules triggered, across the 3 scanned states:

| Rule | Impact | Instances | What it means here |
|---|---|---|---|
| `button-name` | Critical | 2 | The modal's close button and its retry button are real `<button>` elements but contain only an SVG icon — no text, `aria-label`, or `title`, so they have no accessible name. |
| `color-contrast` | Serious | 9 | Status badge text fails the 4.5:1 minimum against its own badge background. |
| `scrollable-region-focusable` | Serious | 1 | The DAG graph's scrollable wrapper (`.graph-wrap`) can overflow but has no way for a keyboard user to focus it and scroll with arrow keys. |

Axe's automated ruleset is deliberately conservative — it does not have a rule for "click handler on a `<div>`," because that's only a violation in combination with missing keyboard handling, which axe can't fully verify statically. That gap is exactly why the manual keyboard pass below matters: it catches the larger, structural problem that the automated scan misses entirely.

## 2. Lighthouse accessibility score

Full report: [`lighthouse-before.json`](./lighthouse-before.json)

**Score: 81 / 100**

Failed audits (initial page load, task-list view only):

| Audit | Weight | Affected nodes |
|---|---|---|
| Background/foreground colors don't have sufficient contrast | 7 | 8 |
| Document does not have a `main` landmark | 3 | 1 |

Lighthouse only audits whatever is in the DOM at first paint, so it doesn't see the modal's unlabeled buttons or the DAG graph's issues the way the multi-state axe-core scan does — worth keeping both numbers rather than treating either as the complete picture.

## 3. Keyboard-only pass

Verified by scripting real `Tab`/`Enter`/`Escape` key presses against the running app (`frontend/scripts/audit-keyboard.mjs`) rather than eyeballing it — every row below is a directly observed result, not a guess.

| Element | Reachable by Tab? | Activatable by Enter/Space? | Notes |
|---|---|---|---|
| Sidebar "Task List" / "DAG Graph" tabs | No | No | `<div onClick>`, no `tabIndex` |
| Status filter dropdown (trigger + 5 options) | No | No | Hand-rolled `<div>` dropdown, click-only |
| Task name (opens retry-history modal) | No | No | `<span onClick>` |
| "Retry" button, task list row | No | No | `<div className="retry-btn" onClick>` — literally a div styled as a button |
| DAG node (click to expand) | No | No | SVG `<g onClick>`, no `role`, `tabIndex`, or `onKeyDown` |
| Modal close button (×) | **Yes** | **Yes** | Real `<button>` — keyboard-operable, but see screen-reader pass below |
| Modal retry button (icon) | **Yes** | **Yes** | Real `<button>` — same caveat |
| Modal — focus on open | — | — | Focus stays on `<body>` when the modal opens; never moves into the dialog |
| Modal — Escape to close | — | — | Verified: pressing Escape does **not** close the modal |
| Modal — focus trap | — | — | None. Tab cycles close → retry → back to `<body>`, escaping the dialog entirely |
| Modal — focus return on close | — | — | Not implemented; nothing restores focus to the element that opened it |

**Result: 6 of 8 distinct interactive control types are completely unreachable by keyboard.** At the DOM-instance level (8 task rows × 2 controls each, plus nav/filter/graph controls) that's roughly 32 individual unreachable elements against 2 that work — a keyboard-only user cannot retry a task, open a DAG node, switch tabs, or filter the list at all without a mouse.

## 4. Screen reader pass (accessibility-tree based)

What each control exposes to assistive tech, read directly from the browser's accessibility tree:

| Element | Exposed role | Accessible name | What a screen reader user gets |
|---|---|---|---|
| Sidebar tabs, filter dropdown, task name links, table "Retry" buttons | *(none — plain text node)* | — | Read as static text if stumbled across during linear reading; **invisible to control-specific navigation** (VoiceOver's Buttons rotor, NVDA's `B` quick-nav) since they carry no interactive role at all |
| Task list | *(no table semantics)* | — | The entire table collapses into one undifferentiated run of text under the page heading — no row count, no column headers, no per-cell navigation. A screen reader user can't jump to "row 3" or ask "what column am I in" |
| DAG graph | `img` (implicit, from bare `<svg>`) | All 8 nodes' text concatenated into one string | The graph reads as a single image with one giant caption — individual nodes cannot be reached or distinguished |
| Modal close button | `button` | *(empty)* | Announced as just "button" — no indication it closes anything |
| Modal retry button | `button` | *(empty)* | Announced as just "button" — no indication it retries the task |
| Modal dialog | *(no role)* | — | No `role="dialog"`, `aria-modal`, or `aria-labelledby` — nothing tells assistive tech a dialog opened or what it's titled |
| Task status changes (e.g. running → failed) | — | — | Confirmed zero `aria-live`/`aria-atomic`/`role="status"` regions anywhere in the codebase (`grep -rn "aria-live" src/` → no matches). A task can fail while the screen reader says nothing |

## 5. Contrast audit

Computed with the actual WCAG relative-luminance formula against every color pair defined in `frontend/src/index.css` (not eyeballed) — see `frontend/scripts` output. AA requires 4.5:1 for normal-size text.

| Element | Foreground | Background | Ratio | Passes AA? |
|---|---|---|---|---|
| Body text | `#e6e6e6` | `#0f1115` | 15.14:1 | Yes |
| Sidebar item (inactive) | `#999999` | `#1a1d24` | 5.92:1 | Yes |
| "Running" badge | `#ffffff` | `#1d4ed8` | 6.70:1 | Yes |
| "Retry" button text | `#ffffff` | `#1d4ed8` | 6.70:1 | Yes |
| **"Pending" badge** | `#9a9a9a` | `#3a3a3a` | **4.04:1** | **No** |
| **"Succeeded" badge** | `#86efac` | `#15803d` | **3.57:1** | **No** |
| **"Failed" badge** | `#fca5a5` | `#b91c1c` | **3.41:1** | **No** |
| **"Retrying" badge** | `#fde68a` | `#b45309` | **4.03:1** | **No** |
| **Disabled "Retry" button text** | `#777777` | `#333333` | **2.82:1** | **No** (fails even the 3:1 large-text minimum) |

**4 of 5 status badges fail AA contrast**, plus the disabled-button state — status color-coding is exactly where the plan expected the worst offenders to be, and that held up.

## 6. Semantic HTML inspection

The plan's suggested one-liner — `grep -rn "onClick" src/ | grep -E "<div|<span"` — undercounts on this codebase, because JSX commonly wraps the `onClick` prop onto its own line rather than keeping it on the opening tag. That one-liner returns **5**. Tracing each `onClick` back to its enclosing element by hand gives the accurate count:

| File | Element | Purpose |
|---|---|---|
| `Sidebar.jsx` | `<div>` | Tab switcher (Task List / DAG Graph) |
| `FilterDropdown.jsx` | `<div>` (trigger) | Opens the status filter menu |
| `FilterDropdown.jsx` | `<div>` (option) | Selects a filter value |
| `TaskList.jsx` | `<span>` | Opens the retry-history modal |
| `TaskList.jsx` | `<div>` | "Retry" action per row |
| `DagGraph.jsx` | `<g>` (SVG) | Opens the retry-history modal from a graph node |

**6 non-semantic interactive elements** (source call-sites; each row in the table renders one, so `TaskList.jsx`'s two account for 16 DOM instances across the 8-task demo, plus 8 more for the DAG nodes when that tab is active).

A 7th `onClick` on `RetryHistoryModal.jsx`'s overlay `<div>` is a backdrop-dismiss handler, not counted above — it's a supplementary close mechanism, not the only way to reach a control. It's still worth fixing alongside Escape-key support, since right now it and the unlabeled × button are the *only* ways to close the modal at all.

---

# Day 2 — Fixes and after-numbers

Date: 2026-08-24

Fixed in the dependency order the plan called for — semantic HTML first (everything else depends on it), then keyboard handling, ARIA for dynamic content, focus management, then contrast — and re-ran the identical scripts from Day 1 against the fixed app.

## What changed

1. **Semantic HTML.** Sidebar tabs are now `<button>`s inside a `<nav aria-label="Dashboard sections">`; the main content area is a real `<main id="main-content">`; the task list is a real `<table>` with `<caption>`, `<thead>`, `<th scope="col">`; the status filter is a native `<select>`; the task-name link and "Retry" action are real `<button>`s instead of a `<span>`/`<div>`.
2. **Keyboard handling.** The DAG's SVG `<g>` nodes got `role="button"`, `tabIndex={0}`, a descriptive `aria-label`, and an `onKeyDown` handler for Enter/Space — the exact pattern the plan specified, since SVG elements don't get keyboard behavior for free the way native HTML does. The scrollable `.graph-wrap` container got `tabIndex={0}` and `role="region"` so it's keyboard-focusable and scrollable with arrow keys.
3. **ARIA for dynamic content.** Added a `<div aria-live="polite" aria-atomic="true" className="sr-only">` in `App.jsx` that diffs each poll against the previous one and announces `"{task} is now {state}"` whenever a task's status actually changes. Icon-only buttons (modal close, modal retry) got `aria-label`; their SVG icons got `aria-hidden="true"`.
4. **Focus management.** Installed `focus-trap-react` for the modal rather than hand-rolling it, per the plan's recommendation — it now traps Tab within the dialog, moves focus to the first focusable element on open, restores focus to whichever element opened it on close, and closes on Escape, all via the library. The default browser focus outline was replaced with an explicit `:focus-visible` ring (`#7cc4ff`, verified at 10:1+ contrast against every background it appears on) instead of the old blanket `outline: none`. A skip link (`Skip to main content` → `#main-content`) was added as the first focusable element on the page.
5. **Contrast fixes.** Status badge and disabled-button colors were swapped for ones verified against the real WCAG formula before being applied (see the "Compute AA-passing colors" step below) — badge backgrounds were kept, foreground text was changed to white or near-white, which comfortably clears 4.5:1 on every badge color.

One implementation detail worth recording because it cost real debugging time: the first `focus-trap-react` integration conditionally *mounted* the trap only while the modal was open. That works in production, but in development, React's `<StrictMode>` deliberately mounts, unmounts, and remounts every component once to catch state bugs — and doing that to a freshly-activated focus trap fires a spurious `onDeactivate` right after opening, closing the modal immediately. The fix (and the pattern `focus-trap-react` is actually designed around) is to keep the trap permanently mounted and toggle its `active` prop instead, hiding the dialog with `display: none` while inactive. `componentDidMount` only calls `activate()` when `active` is already `true`, so StrictMode's double-invoke on initial mount (`active=false`) is a no-op, and later opens/closes go through `componentDidUpdate`, which StrictMode doesn't double-invoke.

## 1. Automated scan — axe-core (after)

Full results: [`audit-after.json`](./audit-after.json)

| Impact | Before | After |
|---|---|---|
| Critical | 2 | 0 |
| Serious | 10 | 0 |
| Moderate | 0 | 0 |
| Minor | 0 | 0 |
| **Total** | **12** | **0** |

Zero violations across all four scanned states (task list, DAG graph, modal open, filter open).

## 2. Lighthouse accessibility score (after)

Full report: [`lighthouse-after.json`](./lighthouse-after.json)

**Score: 100 / 100** (up from 81/100), zero failed audits.

## 3. Keyboard-only pass (after)

Re-ran `frontend/scripts/audit-keyboard.mjs` (updated to check dialog visibility and keyboard activation rather than just DOM presence, now that the modal stays mounted and toggles visibility instead of unmounting) against the fixed app:

| Element | Reachable by Tab? | Activatable by Enter/Space? | Notes |
|---|---|---|---|
| Skip link | **Yes** (first Tab stop) | **Yes** | Jumps to `#main-content` |
| Sidebar tabs | **Yes** | **Yes** | Real `<button>` |
| Status filter | **Yes** | **Yes** | Native `<select>` |
| Task name link | **Yes** (all 8) | **Yes** | Real `<button>` |
| "Retry" button, task list row | **Yes** (all 8) | **Yes** | Real `<button>`; correctly skipped in tab order when `disabled` while a task is running/retrying |
| DAG node | **Yes** (all 8, individually) | **Yes** — verified: focusing a node and pressing Enter opens the modal | `role="button"`, `tabIndex={0}`, `onKeyDown` |
| Modal — focus on open | — | — | Verified: focus moves to the close button automatically |
| Modal — Escape to close | — | — | Verified: closes the dialog |
| Modal — focus trap | — | — | Verified: Tab cycles only between "Retry" and the close button, never escapes to the page behind |
| Modal — focus return on close | — | — | Verified: focus returns to the exact task-name button that opened it |

**Result: 0 of 8 control types unreachable** (was 6 of 8).

## 4. Screen reader pass (after)

Re-ran the same accessibility-tree dump (`frontend/scripts/audit-a11y-tree.mjs`):

| Element | Exposed role | Accessible name | What changed |
|---|---|---|---|
| Sidebar tabs, task names, "Retry" buttons | `button` | Visible text (e.g. `"Task List"`, `"extract_orders"`) | Now real, named, control-navigable buttons |
| Status filter | `combobox "Filter by status"` | — | Native select with its 6 options exposed |
| Task list | `table "Workflow tasks and their current status"` | — | Full row/column structure — `row "extract_orders succeeded 0 Retry"`, individual `columnheader`s, per-cell `button`s |
| DAG graph | 8 individually-named `button`s inside a labeled `region` | e.g. `"Task validate_schema, status succeeded, 0 retries. Activate to view retry history."` | Was one `img` blob; now each node is independently reachable and self-describing |
| Modal close button | `button` | `"Close dialog"` | Was empty |
| Modal retry button | `button` | `"Retry task extract_orders"` | Was empty |
| Modal dialog | `dialog "extract_orders"` | — | `role="dialog"` + `aria-modal` + `aria-labelledby` now present and correctly picked up |
| Task status changes | — | — | `aria-live="polite"` region now announces `"{name} is now {state}"` on every real transition |

## 5. Contrast audit (after)

Same WCAG relative-luminance computation, run against the updated `frontend/src/index.css` values:

| Element | Foreground | Background | Ratio | Passes AA? |
|---|---|---|---|---|
| "Pending" badge | `#e5e5e5` | `#3a3a3a` | 9.03:1 | Yes |
| "Succeeded" badge | `#ffffff` | `#15803d` | 5.02:1 | Yes |
| "Failed" badge | `#ffffff` | `#b91c1c` | 6.47:1 | Yes |
| "Retrying" badge | `#ffffff` | `#b45309` | 5.02:1 | Yes |
| Disabled "Retry" button text | `#d4d4d4` | `#333333` | 8.52:1 | Yes |
| Focus ring vs. page background | `#7cc4ff` | `#0f1115` | 10.08:1 | Yes |

**0 of 11 pairs fail AA** (was 5 of 13). Backgrounds were kept as-is; only foreground text changed, so the badges still read as the same colors at a glance.

## 6. Semantic HTML inspection (after)

`grep -rn "onClick" src/ --include="*.jsx"` now shows every remaining `onClick` attached either to a real `<button>`, the modal's backdrop-dismiss `<div>` (a supplementary close mechanism, not the only one now that Escape and a labeled close button both work), or the DAG's SVG `<g role="button" tabIndex={0}>` — which can't be a native `<button>` since SVG doesn't support one, but now carries the full ARIA button contract instead of being a bare click target.

**0 non-semantic interactive elements** (was 6).

---

## Summary

| Metric | Before | After |
|---|---|---|
| Lighthouse Accessibility Score | 81 / 100 | **100 / 100** |
| axe-core violations (deduplicated, 3–4 states) | 12 (2 critical, 10 serious) | **0** |
| Keyboard-unreachable control types | 6 of 8 | **0 of 8** |
| Contrast failures | 5 of 13 pairs checked | **0 of 11** |
| Non-semantic interactive elements (`div`/`span` standing in for a button) | 6 | **0** |
| `aria-live` regions for dynamic status updates | 0 | **1** |

Day 3 adds automated regression coverage for all of this — component-level `jest-axe` tests and a Playwright keyboard-navigation E2E test — wired into CI, so a future PR can't silently reintroduce any of the above.
