# Balance log

One entry per tuning pass: what changed, why, and the result. Earlier milestones (M15-E to M17) are recorded in
`docs/specs/victory.md` §9–§11 and `docs/PROGRESS.md`.

## M18: mobile-era ecosystem (branch `m18/mobile-ecosystem`)

All passes: `npm run balance -- --runs 80 --difficulty hard --seed 1 --bots hardware,platform,saas,moonshot`
(strategy bots only; the baselines and probes are covered by the final 200-run gate). Columns: win % (Legacy
median win tick); "tp" = third-party products on the winner's platforms at a hardware Legacy win.

| Pass | Change | Why | HW | PL | SA | AI | Spread | HW Legacy wins with ≥ 2 owners |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | baseline (release/v1, 3aed53d) | | 41.3 (2,504) | 37.5 (3,300) | 40.0 | 42.5 | 5.0 | 27/33 (≥ 2 products 33/33) |
| 1 | rival smartphones: new-category rotation (rivals.md §3.6 b′), phone-first Titan/FF priorities, Titan/FF networking share .2 | no rival phone before ~2,600, so app stores had no mobile host in era 5 | 32.5 (2,475) | 68.8 (2,971) | 43.8 | 56.3 | 36.3 | (≥ 2 products 26/26) |
| 2 | + split host choice: rival products spread over host families ∝ score², fixed per-product draw (market.md §5.7 draft) | broaden the hardware ecosystem | 16.3 (2,489) | 78.8 (2,915) | 48.8 | 50.0 | 62.5 | 9/13 |
| 3 | split host reverted; `legacy.share` .65 → .6, `minThirdParty` .6 → .7 | HW fails on share; PL's peak third-party share (.75) is below HW's (.91) | 33.8 (2,485) | 61.3 (2,942) | 43.8 | 57.5 | 27.5 | 23/27 |
| 4 | `minThirdParty` .7 → .78 | PL is now the outlier; its third-party share peaks lower than HW's | 31.3 (2,485) | 35.0 (2,604) | 43.8 | 57.5 | 26.3 | 21/25 |
| 5 | `minThirdParty` .74; Vertical Integration `platformAttract` ×.6 → ×.75 (data) | make VI hardware viable (prem+VI 0/21) | 21.3 (2,488) | 48.8 (2,892) | 51.3 | 52.5 | 31.3 | 12/17 |
| 6 | VI attract back to ×.6; rotation limited to hardware categories (`rotate.kinds`); HW bot Integration draw VI/PE .4/.6 → .2/.8 (bots.md §4); `minThirdParty` .74 | VI ×.75 also made Titan phone families better hosts (HW fell); software rotation sent Incumbent SaaS apps to the AI bot's cloud; HW VI arms win 7% vs PE 56% | 40.0 (2,504) | 40.0 (2,840) | 53.8 | 53.8 | 13.8 | 27/32 |
| 7 | `minThirdParty` .72; `marketCap.threshold` 7.0e13 → 7.4e13; `moonshot.chanceAdd` −.22 → −.26 | PL's third-party share is its binding condition; SaaS and AI above the pack | 40.0 (2,504) | 46.3 (2,849) | 41.3 | 57.5 | 17.5 | 27/32 |
| 8 | `minEcosystem` 1.7e11 → 1.55e11, `holdWeeks` 143 → 150; `marketCap.threshold` 7.2e13; `moonshot.costMult` 1.7 → 1.75 | HW lost runs fail on the ecosystem bar (peak $148B/yr); the hold keeps its median above 2,450 | 41.3 (2,491) | 46.3 (2,845) | 50.0 | 55.0 | 13.8 | 28/33 |
| 9 | `legacy.share` .6 → .68, `holdWeeks` 156, `minEcosystem` 1.45e11 | the AI bot's incidental Legacy (cloud + foundation-model hosting, third-party share ~1.0) is cut by the share term; HW and PL fail on other terms | 42.5 (2,484) | 46.3 (2,848) | 50.0 | 47.5 | 7.5 | 28/34 (≥ 2 products 34/34) |

**Gate** (`npm run balance -- --runs 200 --difficulty hard`, seed 1, at 3ec4971, rules hash 252a800b300a84a6, fingerprint
8a58bf619e5ad37f): 6/6 PASS. Hardware 45.5% (Legacy median 2,468), platform 48.5% (Legacy 2,858), SaaS 52.0%,
AI 48.5%; spread 6.5 pp. Hardware Legacy wins: ≥ 2 third-party products 91/91, ≥ 2 material 89/91, ≥ 2 rival owners
78/91. Random 0%, naive 0%, probes ≤ 3% (poach).
