# Roadmap

Phase 0 · 2026-10-09

Size (part-time work, rough): **S** about 1–2 days · **M** about 3–5 days · **L** about 1–2 weeks.

| Phase | Name | Size | Status |
|---|---|---|---|
| 0 | Planning | S | Done |
| 1 | Foundation | L | Done (first deploy moved to 5.5) |
| 2 | Authentication | M | Done |
| 3 | Accounts | M | Done |
| 4 | Transactions, categories, transfers | L | Done |
| 5 | Dashboard | M | Done |
| **5.5** | **MVP release** | M | Done: live since 2026-10-12, at `https://sss.fnsmaker.site` since 2026-11-24 (no VPN needed in Laos). Sign-up closed, error and 404 pages, browser tests in CI and a data export are in. Loading states and the accessibility pass moved to the design phase |
| 6 | Budgets | M | Done (2026-10-12) |
| 7 | Savings goals | M | Done: released to the live site on 2026-10-12 |
| 7.5 | Design: the new look | L | Done: released to the live site on 2026-10-31 (look A on every screen, category icons and colours, loading screens, an accessibility checker, measured at 6 widths). Plan and results: [design-brief.md](../.claude/context/design-brief.md) |
| 7.6 | Fixes: one card per bank, the bank's minimum, goal money in accounts | M | Done: released to the live site on 2026-11-02 (PRs #34–#36, [ADR-012](adr/012-goal-money-sits-in-an-account.md)) |
| 8 | Net worth and exchange rates | M | 4th in the new order |
| 9 | Investments | L | Last: only once the owner invests |
| 10 | Analytics | M | Done: released to the live site on 2026-11-13 (release PR #61). An Insights page under More: month-by-month bars, a pie for each month, a normal month, where money usually goes, biggest expenses, budgets kept and where money came from ([ADR-016](adr/016-insights-worked-out-on-open.md)) |
| 11 | PWA and offline | M | Done: released to the live site on 2026-11-02 (release PR #42). Install on the phone with its own icon (PR #39), saved pages open offline and are forgotten at log-out (PR #40, [ADR-013](adr/013-saved-copies-on-the-phone.md)), and the five main pages are saved in the background so they work offline without being opened first (PR #43). Adding entries offline is a later step. **Offline removed 2026-11-14** (owner) and released the same day (release PR #65): install stays, offline viewing and adding are gone ([ADR-017](adr/017-no-offline.md)). |
| 12 | Production hardening | M | 5th in the new order (small parts may come earlier) |

## Order from here (owner, 2026-11-02)
The owner is a student in Laos, so the order now follows what helps daily use most:
1. **Own domain** (removes the VPN; `.vercel.app` is blocked in Laos, see [deploy.md](deploy.md) §7). **Done 2026-11-24:** `sss.fnsmaker.site`.
2. **Phase 11, PWA and offline:** installing on the phone first (manifest, icons, a home-screen app), then viewing data offline. Adding entries offline (saved on the phone and sent later) is a separate, later step. Data saved on the phone is wiped at log-out. **Done: released 2026-11-02.**
3. **Phase 10, Analytics:** best after 2–3 months of real data. **Done: released 2026-11-13** (built early; averages fill in as months finish).
4. ~~**Adding entries offline**~~ **Dropped 2026-11-14** (owner), together with offline viewing ([ADR-017](adr/017-no-offline.md)).
5. **An iPhone Shortcut** (owner, 2026-11-13): screenshot a payment, read the amount on the phone, confirm, send it to the app with a key that can only add entries. Built (#66, #67) and released 2026-11-25 **switched off** (#70: `SHORTCUT_ENABLED` unset in Production). Since 2026-12-13 (owner) the Shortcut is **typing only**: no screenshot reading. Next, after item 7: the step-by-step guide, a real iPhone test, then switch it on.
6. **Lent and borrowed** (owner, 2026-11-24): track money lent to and borrowed from people, with repayments in any currency. Plan: [loans.md](../.claude/context/loans.md). **Done: released 2026-11-25** (release PR #74; #69, #71–#73, [ADR-019](adr/019-people-are-iou-jars.md)).
7. **Talk to Claude about your money (MCP)** (owner, 2026-12-13): connect the Claude app, let it read a messy bank history, ask you, and add the entries. It can look and add, never change or delete. Plan: [mcp.md](../.claude/context/mcp.md), [ADR-020](adr/020-ai-apps-look-and-add.md). **In progress.**
8. **Phase 8, Net worth and exchange rates:** when holding dollars or baht matters more.
9. **Phase 12, Production hardening.**
10. **Phase 9, Investments:** only when the owner invests.

## MVP

### Phase 1: Foundation
1. **App skeleton:** Next.js (TypeScript strict, App Router, `src/`), Tailwind v4, shadcn/ui, ESLint (with module-boundary rules), Prettier, `.gitattributes`, and a project `CLAUDE.md` listing the real commands.
2. **Database:** Supabase CLI, `supabase init`, the first migrations from [database.md](database.md), seed data, pgTAP tests, and generated types. (`lib/supabase` and `lib/env.ts` move to Phase 2, their first real user.)
3. **Tests:** Vitest with the `money` module and its full tests, pgTAP tests for RLS and constraints, and a Playwright smoke test.
4. **CI:** a GitHub Actions workflow.
5. **First deploy:** moved to Phase 5.5 (your decision, 2026-10-10). Until then, each phase adds its deploy steps to [deploy.md](deploy.md) while they're fresh.

**Done when:** every check passes locally and in CI. ✅ Done 2026-10-10.

### Phase 2: Authentication
`lib/supabase` clients and `lib/env.ts` (with `.env.example`), sign-up, login, logout, forgot and reset password, `/auth/callback`, `proxy.ts`, the logged-in layout that checks the user, profile settings (name, base currency, time zone), `messages/en.ts`, and an end-to-end auth test.
**Done when:** logged-out visitors are redirected, a password reset works through the local email inbox, and the RLS tests pass.

### Phase 3: Accounts
Create (with an opening balance, via `create_account`), edit, archive and unarchive, a list grouped by currency with balances, and a detail page.
**Done when:** balances match the seed data, and user B can't see user A's accounts (pgTAP and e2e).

### Phase 4: Transactions (the core)
1. Category management (custom categories, archive)
2. Quick-add sheet and the full income/expense form
3. History with filters, search and sort kept in the URL
4. Edit and soft delete
5. Transfers, including currency exchange (`create_transfer`, `update_transfer`, `delete_transfer`)
6. "Set balance" adjustments

**Done when:** an expense is recorded in under 5 seconds on a phone, and transfers never show up in income or expenses (unit, DB and e2e tests).

### Phase 5: Dashboard
Per currency: total balance, this month's income, expenses and savings rate, spending by category (one chart), 10 recent transactions, and a month switcher.
**Done when:** the numbers match hand-calculated seed data in tests.

### Phase 5.5: MVP release
**First deploy**, following [deploy.md](deploy.md): Supabase staging and production projects, Vercel, environment variables, migrations. Then error and 404 pages, loading states, an accessibility pass, responsive measurements at all six widths, a clean Supabase Security Advisor report, e2e tests in CI, and closing public sign-up. Then **use it every day for two weeks** before Phase 6. Real use shows what to fix better than any plan does.

## After the MVP

| Phase | Key points |
|---|---|
| 6 Budgets | One budget per category per month, in one currency. Progress, overspending warning, history against actual spending. |
| 7 Savings goals | A target, deadline and contributions; progress bar; optional link to a savings account. |
| 8 Net worth | Assets and liabilities from account types. Exchange rates typed in by hand. History worked out from transactions, so no snapshots are needed. |
| 9 Investments | Instruments, buy and sell trades with fees, average cost basis, prices typed in by hand, profit/loss, allocation. |
| 10 Analytics | Trends, largest expenses, average monthly spending, budget performance. Every number explains how it was calculated. |
| 11 PWA | Manifest, icons, installability, and offline viewing of cached data. |
| 12 Production | Two-factor login, security headers, logging, performance, a full accessibility and security review, data export. |

## Risks

| Risk | Plan |
|---|---|
| Scope creep | The MVP list in [requirements.md](requirements.md) is fixed. New ideas go into a "Later" list. |
| Free Supabase projects pause when they sit unused | Daily use avoids it. Check the free plan's limits at the 5.5 deploy. |
| Losing real financial data | Check what backups the Supabase plan includes; add an export before Phase 6. |
| Library changes (Next.js, Supabase) | Pin versions, and read the release notes before upgrading. |
