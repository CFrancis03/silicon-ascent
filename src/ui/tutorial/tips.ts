// Contextual tips (docs/specs/tutorial.md §5): one-time cards the first time something happens, in any run.
// `edge` triggers compare the previous and next game state; `level` triggers hold whenever their condition does.
import { BALANCE } from '../../data/balance';
import { gameData } from '../../data';
import { capacityUtilization, channelGatesDemand, debtInfo, quitRisk } from '../../sim';
import type { GameState } from '../../sim';
import { CAPACITY_ALERT_UTIL } from '../alerts';
import { eraName } from '../era';
import { useGameStore } from '../store';
import { AT_RISK_QUIT_P } from '../screens/people/constants';
import { usePeopleUi } from '../screens/people/peopleStore';
import { useMarketUi } from '../screens/market/uiStore';
import { useProductsUi } from '../screens/products/uiStore';
import { computeViews } from '../screens/techTree/model';
import { useTreeUi } from '../screens/techTree/uiStore';

/** Tip thresholds (spec §5). */
export const TIP_K = {
  debtRatio: 0.5,
  /** Fraction of the maximum board pressure. */
  boardFrac: 0.5,
  /** Weeks an edge tip waits in the queue before it expires. */
  expiryWeeks: 13,
  queueMax: 3,
  /** The doctrine tip waits until the player owns this many techs bought in the run... */
  doctrineMinTechs: 3,
  /** ...or this many weeks have passed since the run started. */
  doctrineMinWeeks: 26,
} as const;

export type TipParams = Record<string, string>;

export interface TipDef {
  id: string;
  kind: 'edge' | 'level';
  /** Copy with {placeholders} filled from the params the trigger returns. */
  copy: string;
  /** Edge: a non-null result means it fired. */
  edge?: (prev: GameState, next: GameState) => TipParams | null;
  /** Level: a non-null result means the condition holds. */
  level?: (g: GameState) => TipParams | null;
  /** What Show me does (goes to the screen and applies the noted state). */
  show: (g: GameState) => void;
}

const go = (screen: Parameters<ReturnType<typeof useGameStore.getState>['setScreen']>[0]): void => useGameStore.getState().setScreen(screen);

/** Bring an anchored element into view inside its panel after the screen has rendered. */
function reveal(anchor: string): void {
  const run = (): void => document.querySelector<HTMLElement>(`[data-tour="${anchor}"]`)?.scrollIntoView?.({ block: 'nearest' });
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(run));
  else run();
}

const rivalName = (g: GameState, id: string): string => g.rivals.find((r) => r.id === id)?.name ?? 'A rival';

function newMove(prev: GameState, next: GameState, kind: string) {
  return next.rivalActivity.moves.find((m) => m.kind === kind && m.tick > prev.tick);
}

// Node statuses only change with the research slice or the era, so the per-tick check is cached on those.
let doctrineCache: { research: GameState['research']; era: number; value: boolean } | null = null;
function doctrineAvailable(g: GameState): boolean {
  if (doctrineCache && doctrineCache.research === g.research && doctrineCache.era === g.world.era) return doctrineCache.value;
  const views = computeViews(g, gameData);
  const value = gameData.techTree.some((n) => n.type === 'doctrine' && views.get(n.id)?.status === 'available');
  doctrineCache = { research: g.research, era: g.world.era, value };
  return value;
}

/** The first doctrine that can be taken now (tree order), or undefined. */
export function firstAvailableDoctrine(g: GameState): string | undefined {
  const views = computeViews(g, gameData);
  return gameData.techTree.find((n) => n.type === 'doctrine' && views.get(n.id)?.status === 'available')?.id;
}

/** The garage era already offers a doctrine, so its tip waits for a few bought techs or some weeks of play. */
export function doctrineTipReady(g: GameState): boolean {
  if (g.tick - g.meta.startTick >= TIP_K.doctrineMinWeeks) return true;
  return Object.values(g.research.owned).filter((t) => t > g.meta.startTick).length >= TIP_K.doctrineMinTechs;
}

/** Whether any doctrine node can be taken now (the doctrine tip, and Chapter 3's offer). */
export const hasAvailableDoctrine = doctrineAvailable;

export const TIPS: readonly TipDef[] = [
  {
    id: 'price-war', kind: 'edge',
    copy: 'Price war. {rival} cut prices against you. You can match, hold and compete on quality, or move to another segment. Deep cuts lose money on every sale.',
    edge: (p, n) => {
      const m = newMove(p, n, 'priceWar');
      return m ? { rival: rivalName(n, m.rivalId) } : null;
    },
    show: () => go('market'),
  },
  {
    id: 'term-sheet', kind: 'edge',
    copy: 'A term sheet. Investors offer cash for part of the company. Check the dilution and the revenue target. It expires soon.',
    edge: (p, n) => (p.finance.termSheet === null && n.finance.termSheet !== null ? {} : null),
    show: () => {
      go('finance');
      reveal('funding');
    },
  },
  {
    id: 'era-change', kind: 'edge',
    copy: '{era} has begun. Segment sizes jumped and buyers want new things. Older parts lose appeal. Look for openings on the Market screen.',
    edge: (p, n) => (n.world.era > p.world.era ? { era: eraName(n.world.era) } : null),
    show: () => go('market'),
  },
  {
    id: 'quit-risk', kind: 'level',
    copy: '{name} may quit soon. Low morale or burnout drives it. Raise pay, stop crunch or ease the load. The At risk filter on People shows everyone like this.',
    level: (g) => {
      const e = quitRisk(g).employees.find((x) => x.pQuit >= AT_RISK_QUIT_P && !g.company.staff.find((s) => s.id === x.employeeId)?.isFounder);
      return e ? { name: e.name } : null;
    },
    show: () => {
      go('people');
      usePeopleUi.getState().setFilters(['risk']);
    },
  },
  {
    id: 'capacity', kind: 'level',
    copy: 'You are turning buyers away. Demand is above what your {channel} staff can handle. Lost sales go to nobody, and long shortages hurt your reputation.',
    level: (g) => {
      const ch = Object.values(capacityUtilization(g).channels).find((c) => channelGatesDemand(c.channel) && c.load > 0 && c.utilization > CAPACITY_ALERT_UTIL);
      return ch ? { channel: ch.channel } : null;
    },
    show: () => {
      useMarketUi.getState().setTab('capacity');
      go('market');
    },
  },
  {
    id: 'rival-copy', kind: 'edge',
    copy: '{rival} is copying {product}. A cheaper clone arrives in a few months. Update yours or move up-market first.',
    edge: (p, n) => {
      const m = newMove(p, n, 'copy');
      if (!m) return null;
      return { rival: rivalName(n, m.rivalId), product: /copying your (.+?)\.?$/.exec(m.text)?.[1] ?? 'your product' };
    },
    show: () => go('rivals'),
  },
  {
    id: 'poached', kind: 'edge',
    copy: '{rival} hired away one of your people. Well-paid, loyal staff are harder to poach.',
    edge: (p, n) => {
      const m = newMove(p, n, 'poach');
      return m ? { rival: rivalName(n, m.rivalId) } : null;
    },
    show: () => go('people'),
  },
  {
    id: 'decline', kind: 'edge',
    copy: '{product} is in decline. It looks old next to newer products. Release an update, ship a new version, or retire it.',
    edge: (p, n) => {
      const old = new Map(p.products.map((x) => [x.id, x.stage]));
      const hit = n.products.find((x) => x.stage === 'decline' && old.has(x.id) && old.get(x.id) !== 'decline');
      return hit ? { product: hit.name, id: hit.id } : null;
    },
    show: (g) => {
      go('products');
      const hit = g.products.find((x) => x.stage === 'decline');
      if (hit) useProductsUi.getState().select(hit.id);
    },
  },
  {
    id: 'tech-debt', kind: 'level',
    copy: 'Tech debt is piling up. It slows development and lowers quality and morale. Set a paydown share on Finance.',
    level: (g) => (debtInfo(g).ratio >= TIP_K.debtRatio ? {} : null),
    show: () => {
      go('finance');
      reveal('tech-debt');
    },
  },
  {
    id: 'doctrine', kind: 'level',
    copy: 'A doctrine is available. Doctrines lock out their alternatives for the whole run. Read every option before you pick.',
    level: (g) => (doctrineTipReady(g) && doctrineAvailable(g) ? {} : null),
    show: (g) => {
      go('tech');
      const ui = useTreeUi.getState();
      ui.setSearch('doctrine');
      // Go to a doctrine the player can take now, not a locked one from a later era.
      const id = firstAvailableDoctrine(g);
      if (id) {
        ui.select(id);
        ui.requestFocus(id);
      }
    },
  },
  {
    id: 'board', kind: 'level',
    copy: 'The board is getting restless. Missed targets raise pressure. If it fills while you own under half the company, you are fired.',
    level: (g) => (g.finance.boardPressure >= TIP_K.boardFrac * BALANCE.finance.maxPressure ? {} : null),
    show: () => {
      go('finance');
      reveal('board');
    },
  },
];

export const tipById = (id: string): TipDef | undefined => TIPS.find((t) => t.id === id);

export function fillTip(copy: string, params: TipParams): string {
  return copy.replace(/\{(\w+)\}/g, (whole, k: string) => params[k] ?? whole);
}
