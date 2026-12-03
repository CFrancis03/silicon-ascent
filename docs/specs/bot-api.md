# Bot-facing API contract (studio lead)

The balance bots (tools/balance/bots) play through the same public API as the UI. Every sim milestone (M3–M5) must provide the pieces below for its own system; the balance-tester consumes them.

- `ACTION_TYPES: readonly Action['type'][]` — runtime list exported from src/sim/index.ts (a test asserts it matches the `Action` union and that the random bot can generate each).
- Selectors take the difficulty mods from `ctx.diff` (or a `TickContext`), never the global DIFFICULTY table, so harness overrides reach bots and UI alike.
- **Products/market (M3):** design options for a category (unlocked components, allowed models/segments/platforms), `previewProduct(state, draft, ctx)` quote (dev weeks, quality, unit cost, attractiveness vs pool), product list/detail, segment overview with shares, capacity utilization per channel.
- **Rivals (M4):** rival list with archetype, products, share by segment, threat level; pending acquisition offers.
- **Finance (M5):** `valuation(state)`, `annualRevenue(state)`, funding options with terms (amount, dilution, targets), loan quotes, IPO eligibility, `victoryProgress(state)` per path (fraction toward each victory condition).
- **Events/world (M5):** pending event with choices whose `requires` are already evaluated (available + reason), era advancement working (world era must advance; bots can't research past era 1–2 until it does).
