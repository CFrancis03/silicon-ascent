// Pipeline step 4 — development (docs/specs/market.md §4): team work on products in development and on
// in-flight updates/ports (Brooks's law, tech-debt drag, rush/normal/polish), tech-debt paydown and
// gain, design (QP) coverage, launches (quality, launch reputation, awareness, version succession),
// finished updates and ports, and per-product maintenance debt. O(products) plus one O(staff) pass to
// count engineers when anyone is building something.
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import * as productsModule from '../products';
import type { GameState, LogEntry, ProductState, Reputation, RivalState, System } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { componentsOf, contentIndex, designCoverage, devRequiredFor, devWork, emptyMarketResult, eraAt, findLiveProduct, isLiveStage, isUserStock, launchQuality, priceRaiseLoss } = productsModule;

/** Float tolerance for "progress reached the requirement" (not a tunable). */
const DONE_EPS = 1e-9;

export const developmentSystem: System = (state, ctx) => {
  if (state.products.length === 0) return state;
  const P = ctx.balance.products;
  const K = ctx.balance.market;
  const E = ctx.balance.economy;
  const co = state.company;
  const mods = state.research.modifiers;
  const tick = state.tick;
  const index = contentIndex(ctx.data);

  // Engineers per product team (not on leave): the n in Brooks's law.
  let engineers: Map<string, number> | null = null;
  const engineersOn = (id: string): number => {
    if (!engineers) {
      engineers = new Map();
      for (const e of co.staff) {
        if (e.role !== 'engineer' || e.leaveWeeksLeft > 0 || e.assignment.kind !== 'product') continue;
        engineers.set(e.assignment.productId, (engineers.get(e.assignment.productId) ?? 0) + 1);
      }
    }
    return engineers.get(id) ?? 0;
  };

  let techDebt = co.techDebt;
  let reputation: Reputation = co.reputation;
  let staff = co.staff;
  let rivals: RivalState[] = state.rivals;
  const logs: LogEntry[] = [];
  const products: ProductState[] = state.products.slice();
  /** Successions this tick: predecessor id → successor id. */
  const successions: [string, string][] = [];

  for (let i = 0; i < products.length; i++) {
    let p = products[i] as ProductState;
    if (p.stage === 'retired') continue;
    const live = isLiveStage(p.stage);
    const building = p.stage === 'development' || p.update !== null;
    const dpRaw = co.dpByProduct[p.id] ?? 0;

    if (building) {
      const mode = p.devMode;
      const w = dpRaw > 0 ? devWork(dpRaw, engineersOn(p.id), co.debtRatio, co.debtPaydownFrac, mode, mods, P) : null;
      // M39 B3: a remaster's work leaves products.remaster.debtMult × the usual tech debt.
      const debtMult = p.update !== null && p.update.remaster !== null ? P.remaster.debtMult : 1;
      if (w) {
        techDebt = Math.max(0, techDebt - w.debtRemoved) + w.debtAdded * debtMult;
      }
      if (p.stage === 'development') {
        p = {
          ...p,
          devProgress: p.devProgress + (w ? w.progress : 0),
          qpAccum: p.qpAccum + (co.qpByProduct[p.id] ?? 0) * P.dpPerOut,
          techDebtAdded: p.techDebtAdded + (w ? w.debtAdded : 0),
        };
      } else if (p.update && w) {
        p = { ...p, update: { ...p.update, progress: p.update.progress + w.progress }, techDebtAdded: p.techDebtAdded + w.debtAdded * debtMult };
      }
    } else if (live && dpRaw > 0) {
      // Sustaining engineering: a live product's team with nothing to build pays down tech debt.
      const w = devWork(dpRaw, engineersOn(p.id), co.debtRatio, 1, 'normal', mods, P);
      techDebt = Math.max(0, techDebt - w.debtRemoved);
    }

    // Launch.
    if (p.stage === 'development' && p.devProgress >= p.devRequired * (1 - DONE_EPS)) {
      const coverage = designCoverage(p.qpAccum, p.devRequired, P);
      const quality = launchQuality(p.qualityTarget, coverage, p.devMode, modOf(mods, 'qualityBonus'), co.debtRatio, P);
      // A new version is compared with the rest of the pool, not with its own predecessor (no rep farming).
      const avg = poolAverageQuality(state, products, p.categoryId, p.id, p.predecessorId, P.launchRefQuality);
      const seg = index.segments.get(p.targetSegmentId);
      const track = seg ? eraAt(seg.eras, state.world.era).brandTrack : 'consumer';
      const repDelta = clamp((P.launchRep * (quality - avg)) / P.launchRepScale, -P.launchRepMax, P.launchRepMax);
      reputation = { ...reputation, [track]: clamp(reputation[track] + repDelta, 0, E.scaleMax) };

      let awareness = K.awarenessMin;
      let installedBase = 0;
      let users = 0;
      const predIdx = p.predecessorId === null ? -1 : products.findIndex((x) => x.id === p.predecessorId);
      const pred = predIdx >= 0 ? (products[predIdx] as ProductState) : null;
      if (pred && pred.stage !== 'retired') {
        awareness = Math.max(K.awarenessMin, pred.awareness * P.migrationFrac);
        installedBase = pred.installedBase * P.migrationFrac;
        users = pred.users * P.migrationFrac;
        // Re-releasing at a higher price is a price rise for the migrating users / licensed base.
        const loss = priceRaiseLoss(pred.price, p.price, K);
        if (isUserStock(p.businessModel)) users *= 1 - loss;
        if (p.businessModel === 'licensing') installedBase *= 1 - loss;
        products[predIdx] = {
          ...pred,
          stage: 'retired',
          retiredTick: tick,
          update: null,
          users: 0,
          last: emptyMarketResult(),
        };
        successions.push([pred.id, p.id]);
        logs.push({ tick, kind: 'info', text: `${pred.name} is retired; its users move to ${p.name}.` });
      }
      p = {
        ...p,
        stage: 'launch',
        launchedTick: tick,
        quality,
        freshness: 1,
        awareness,
        installedBase,
        users,
        shareEma: 0,
        wonShare: false,
        update: null,
      };
      logs.push({ tick, kind: 'good', text: `Launched ${p.name} (quality ${Math.round(quality)}).` });
    }

    // Finished update or port.
    if (p.update && p.update.progress >= p.update.required * (1 - DONE_EPS)) {
      const u = p.update;
      if (u.portTo !== null) {
        const host = findLiveProduct(state, u.portTo);
        const cat = index.categories.get(p.categoryId);
        if (host && cat && cat.hostCategories.includes(host.categoryId)) {
          p = { ...p, platformId: host.id, update: null, version: { ...p.version, minor: p.version.minor + 1 } };
          logs.push({ tick, kind: 'good', text: `${p.name} now runs on its new platform.` });
        } else {
          p = { ...p, update: null };
          logs.push({ tick, kind: 'bad', text: `${p.name}: the port target is gone; the port was abandoned.` });
        }
      } else if (u.remaster !== null) {
        // M39 B3: the remaster swaps the parts in; fresh again, users and awareness kept; quality capped at the target.
        const cat = index.categories.get(p.categoryId);
        const minor = Math.max(P.remaster.versionMinor, p.version.minor + 1);
        p = {
          ...p,
          update: null,
          componentIds: [...u.remaster],
          devRequired: cat ? devRequiredFor(cat, componentsOf(u.remaster, index), p.qualityTarget, P) : p.devRequired,
          freshness: 1,
          quality: Math.min(p.quality, p.qualityTarget),
          version: { ...p.version, minor },
        };
        logs.push({ tick, kind: 'good', text: `${p.name} ${p.version.major}.${p.version.minor} (remastered) is out.` });
      } else {
        const cap = Math.min(P.qualityMax, p.qualityTarget + P.updateQualityHeadroom);
        p = {
          ...p,
          update: null,
          freshness: Math.min(1, p.freshness + P.updateFreshness),
          quality: Math.max(p.quality, Math.min(cap, p.quality + P.updateQuality)),
          version: { ...p.version, minor: p.version.minor + 1 },
        };
        logs.push({ tick, kind: 'good', text: `${p.name} ${p.version.major}.${p.version.minor} is out.` });
      }
    }

    // Maintenance debt for everything on the market (M39 B3: none for a milked product).
    if (isLiveStage(p.stage) && !p.milk) techDebt += p.devRequired * P.maintDebtFrac;
    products[i] = p;
  }

  // Version succession: the predecessor's team moves to the successor, and products hosted on the old
  // platform version move to the new one (player and rival products alike).
  for (const [oldId, newId] of successions) {
    staff = staff.map((e) =>
      e.assignment.kind === 'product' && e.assignment.productId === oldId ? { ...e, assignment: { kind: 'product', productId: newId } } : e,
    );
    for (let i = 0; i < products.length; i++) {
      const p = products[i] as ProductState;
      if (p.platformId === oldId && p.stage !== 'retired') products[i] = { ...p, platformId: newId };
    }
    if (rivals.some((r) => r.products.some((rp) => rp.platformId === oldId))) {
      rivals = rivals.map((r) =>
        r.products.some((rp) => rp.platformId === oldId)
          ? { ...r, products: r.products.map((rp) => (rp.platformId === oldId ? { ...rp, platformId: newId } : rp)) }
          : r,
      );
    }
  }

  return {
    ...state,
    products,
    rivals,
    company: { ...co, techDebt, reputation, staff },
    log: logs.length > 0 ? state.log.concat(logs) : state.log,
  };
};

/**
 * Mean quality of the live products of a category (player's current list + active rivals), except the
 * launching product and its predecessor, else `fallback`.
 */
function poolAverageQuality(
  state: GameState,
  products: readonly ProductState[],
  categoryId: string,
  excludeId: string,
  predecessorId: string | null,
  fallback: number,
): number {
  let sum = 0;
  let n = 0;
  for (const p of products) {
    if (p.id !== excludeId && p.id !== predecessorId && p.categoryId === categoryId && isLiveStage(p.stage)) {
      sum += p.quality;
      n += 1;
    }
  }
  for (const r of state.rivals) {
    if (r.status !== 'active') continue;
    for (const p of r.products) {
      if (p.status === 'live' && p.categoryId === categoryId) {
        sum += p.quality;
        n += 1;
      }
    }
  }
  return n > 0 ? sum / n : fallback;
}
