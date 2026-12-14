# M26 mid- and late-game play-test: combined summary

Date: 2026-12-14. Two testers played the live build's code (`release/v1` after M25) by hand, in parallel. The full findings, with causes, proposed fixes and screenshots, are in the two halves:

- **[playtest-m26-mid.md](playtest-m26-mid.md)**: eras 2–4, findings **M1–M25**, screenshots `playtest-m26/mid-*.png`
- **[playtest-m26-late.md](playtest-m26-late.md)**: eras 4–6 and the endgame, findings **L1–L27**, screenshots `playtest-m26/late-*.png`

## Coverage

| Half | Sessions | Difficulty | Eras | Run endings |
|---|---|---|---|---|
| Mid | 3 (hardware, business software, platform), about 1,200 weeks by hand | Normal, Hard | 2 → 4 | none (mid game) |
| Late | 6 (hardware, platform x2, moonshot, saas, new garage run), about 1,600 weeks by hand | Normal, Hard | 4 → 6 | 2 victories (Legacy, Moonshot), 2 timeout defeats, 1 bankruptcy (meta check) |

Not covered: Brutal and Story, scenario starts, touch input, the leaderboard, a hand-played Market-cap or Dominance victory, buying a rival. None of the M24 findings F1–F24 regressed. F4 is half fixed (see M11/L17), and F18 is partial.

## Ranked findings, both halves merged

Duplicates across the halves are merged; the IDs point into the two reports.

| Rank | Finding | Severity | Kind | Fix part |
|---|---|---|---|---|
| 1 | L1: managers who coordinate sales/marketing/support/ops show as "Bench"; a research push or designer default pulls them off (revenue -76%) | blocker | UI bug | A |
| 2 | L2: Tech Tree moonshot cost and chance leave out the victory penalty (AGI 74% shown, 48% real) | blocker | UI bug | C |
| 3 | M1 + L9 + M17: every revenue estimate 2–7x too low; no price preview | major | display bug | A |
| 4 | M3: designer pre-ticks the whole research staff | major | UI | A |
| 5 | M4: research idles or wastes points silently | major | UI | A |
| 6 | M6 + L17: event choices selling equity, giving tech or laying off preview as free; unscaled amounts in event text | major | display bug | A |
| 7 | L5: a failed moonshot is only a log line | major | UI | C |
| 8 | L3: market-cap tooltip leaves out sentiment | major | UI | C |
| 9 | L6 (display part): bars for paths that can't finish still look live | major | UI | C |
| 10 | M21 + L10: People screen lag at 170–400 staff | major/minor | perf | B |
| 11 | M9 + L11: salary bulk action cuts pay; team-picking busywork | major | UI | B |
| 12 | M8 + L15: updates with no team stall for years silently | major | UI | A |
| 13 | M18 + L4: earnings calls are most late-game interruptions; "Hype" hides its penalty | major | UI | B |
| 14 | L7: Legacy's main lever (retiring your own apps) is invisible | major | UI | C |
| 15 | M20 + L12: M&A rows and confirms hide the reason, the scale and the effect | minor/major | UI | B |
| 16 | L13: timeout post-mortem blames costs for a profitable company; victory date off by one | major | display bug | A |
| 17 | M2 + M13 + L8: capacity caps hits for years; alerts give impossible advice; no $ lost shown | major | UI part A; rules part is a design question | A |
| 18 | M10: platform data hidden on the OS itself; no host comparison when porting | major | UI | B |
| 19 | M16, M19 + L20, M22 + L22, M23, M24, M25, L16, L19, L21, L24–L27 | minor/polish | UI | A/B/C |

## Design questions (rules changes: not in the display-only fix pass)

These need a decision and a balance re-run, so they are held for the owner:

1. **Mid-game goal (M5) and late-game lull (L6).** Every victory path is closed until era 5/6; cash piles up ($2–4B mid game, $117B late); and the outcome is often decided years before the end.
2. **Market cap rewards hoarding (L3).** Net cash counts about 1.5–1.9x, so spending (acquisitions, events) lowers victory progress.
3. **Capacity cap (M2, L8).** A hit can be capped at 20% of its demand for years, and the 400-seat office cap makes some alerts unfixable.
4. **IPO expectations (M7).** They extrapolate hyper-growth, so a new public company misses every quarter.
5. **Garage events for big companies (M14).** Gated only by `era(1, 2)`.
6. **`users` effects on unit-sale products (M11, L17).** They do nothing.
7. **Era timing (M12).** Era dates always land at the window minimum.
8. **Scoring (L14).** A Hard timeout outscores a Normal victory; early wins barely count.
9. **Late M&A prices (M5, L18).** Rivals cost 5–8x the player's valuation mid game, while startups are trivially cheap late.
10. **Smaller ones.** The dot-com bubble barely registers (M15); no stock splits (L23).
