// Founder tree (docs/specs/progression.md §3.1): traits (exactly one per run, always with a drawback),
// passives (one per slot), slot nodes, quality-of-life and cosmetic nodes. Costs are LP. Effects are folded
// and capped by the sim's resolver (src/sim/meta/bonuses.ts); BALANCE.meta.allowedKeys lists the keys a
// `mod` effect may use. Add nodes by appending entries; ids are referenced by profiles, so never rename one.
// Shipped numbers: a trait is about +6% on one stat and a passive about +3%, so the worst legal loadout
// (best trait + three passives) is exactly 0.06 + 3 × 0.03 = 0.15, the hard cap (the validator checks it).
import type { FounderNodeDef, Role, Discipline, MetaEffect } from '../sim/types';

type Prereqs = FounderNodeDef['prereqs'];
const none: Prereqs = { all: [], any: [], minPassives: 0 };
const needs = (...all: string[]): Prereqs => ({ all, any: [], minPassives: 0 });
const needsAny = (...any: string[]): Prereqs => ({ all: [], any, minPassives: 0 });

const base = { founder: null, cosmeticSlot: null } as const;

function trait(
  id: string,
  name: string,
  description: string,
  cost: number,
  prereqs: Prereqs,
  effects: MetaEffect[],
  role: Role,
  specialty: Discipline | null,
): FounderNodeDef {
  return { id, name, description, kind: 'trait', cost, prereqs, effects, founder: { role, specialty }, cosmeticSlot: null };
}

function passive(id: string, name: string, description: string, cost: number, prereqs: Prereqs, effects: MetaEffect[]): FounderNodeDef {
  return { id, name, description, kind: 'passive', cost, prereqs, effects, ...base };
}

export const founderTree: readonly FounderNodeDef[] = [
  // --- traits (one per run; each carries a drawback) ---
  {
    id: 'generalist',
    name: 'Generalist',
    description: 'No strengths, no weaknesses. You build the first machine yourself.',
    kind: 'trait',
    cost: 0,
    prereqs: none,
    effects: [],
    // null: the BALANCE.economy.founder default (hardware engineer) or the createGame option.
    founder: null,
    cosmeticSlot: null,
  },
  trait(
    'hacker', 'Hacker', 'Software research +6%, marketing effectiveness -4%.', 20, none,
    [{ kind: 'mod', key: 'rp.software', value: 1.06 }, { kind: 'mod', key: 'marketingEff', value: 0.96 }],
    'engineer', 'software',
  ),
  trait(
    'tinkerer', 'Tinkerer', 'Hardware research +6%, sales effectiveness -4%.', 20, none,
    [{ kind: 'mod', key: 'rp.hardware', value: 1.06 }, { kind: 'mod', key: 'salesEff', value: 0.96 }],
    'engineer', 'hardware',
  ),
  trait(
    'dealmaker', 'Dealmaker', 'Funding valuation +6%, board pressure +6%.', 30, none,
    [{ kind: 'mod', key: 'fundingValuation', value: 1.06 }, { kind: 'mod', key: 'boardPressure', value: 1.06 }],
    'sales', null,
  ),
  trait(
    'showman', 'Showman', 'Marketing effectiveness +6%, tech debt gain +6%.', 30, needs('dealmaker'),
    [{ kind: 'mod', key: 'marketingEff', value: 1.06 }, { kind: 'mod', key: 'techDebtGain', value: 1.06 }],
    'marketing', null,
  ),
  trait(
    'data-whisperer', 'Data Whisperer', 'Data research +6%, privacy risk +10%.', 40, needs('hacker'),
    [{ kind: 'mod', key: 'rp.data', value: 1.06 }, { kind: 'mod', key: 'privacyRisk', value: 1.1 }],
    'researcher', null,
  ),
  trait(
    'operator', 'Operator', 'Operations capacity +6%, all research -3%.', 40, needsAny('tinkerer', 'dealmaker'),
    [{ kind: 'mod', key: 'opsCapacity', value: 1.06 }, { kind: 'mod', key: 'rp.all', value: 0.97 }],
    'ops', null,
  ),
  trait(
    'visionary', 'Visionary', 'Moonshot cost -6%, burnout gain +6%.', 50, needsAny('hacker', 'tinkerer'),
    [{ kind: 'mod', key: 'moonshotCost', value: 0.94 }, { kind: 'mod', key: 'burnoutGain', value: 1.06 }],
    'researcher', null,
  ),

  // --- passives (one per slot) ---
  passive('seed-money', 'Seed Money', 'Start with 3% more cash.', 15, none, [{ kind: 'startCash', value: 1.03 }]),
  passive('old-network', 'Old Network', 'Start with +3 investor reputation.', 20, none, [{ kind: 'startRep', track: 'investor', value: 3 }]),
  passive('brand-heritage', 'Brand Heritage', 'Start with +3 consumer reputation.', 20, needs('old-network'), [
    { kind: 'startRep', track: 'consumer', value: 3 },
  ]),
  passive('talent-scout', 'Talent Scout', 'Candidates are 3 skill points better on average.', 25, none, [
    { kind: 'mod', key: 'candidateSkill', value: 3 },
  ]),
  passive('lean-ops', 'Lean Ops', 'Rent -3%.', 25, needs('seed-money'), [{ kind: 'mod', key: 'rentCost', value: 0.97 }]),
  passive('clean-code', 'Clean Code', 'Tech debt accrues 3% slower.', 30, needs('talent-scout'), [
    { kind: 'mod', key: 'techDebtGain', value: 0.97 },
  ]),
  passive('loyal-crew', 'Loyal Crew', 'Staff quit 3% less often.', 30, needs('talent-scout'), [{ kind: 'mod', key: 'quitChance', value: 0.97 }]),
  passive('keen-eye', 'Keen Eye', 'Rival research is observed 3 points cheaper.', 35, needs('lean-ops'), [
    { kind: 'mod', key: 'observedDiscount', value: 0.03 },
  ]),

  // --- slots ---
  {
    id: 'second-slot',
    name: 'Second Slot',
    description: 'Take two passives into a run.',
    kind: 'slot',
    cost: 40,
    prereqs: { all: [], any: [], minPassives: 2 },
    effects: [],
    ...base,
  },
  {
    id: 'third-slot',
    name: 'Third Slot',
    description: 'Take three passives into a run.',
    kind: 'slot',
    cost: 80,
    prereqs: needs('second-slot'),
    effects: [],
    ...base,
  },

  // --- quality of life and cosmetics (no sim effect) ---
  {
    id: 'planner',
    name: 'Planner',
    description: 'Research queue templates and "queue path to X".',
    kind: 'qol',
    cost: 15,
    prereqs: none,
    effects: [],
    ...base,
  },
  {
    id: 'era-palettes',
    name: 'Era Palettes',
    description: 'Alternate colour themes for every era.',
    kind: 'cosmetic',
    cost: 25,
    prereqs: none,
    effects: [],
    founder: null,
    cosmeticSlot: 'palette',
  },
  {
    id: 'portraits',
    name: 'Portraits',
    description: 'A set of founder portraits.',
    kind: 'cosmetic',
    cost: 10,
    prereqs: none,
    effects: [],
    founder: null,
    cosmeticSlot: 'portrait',
  },
];
