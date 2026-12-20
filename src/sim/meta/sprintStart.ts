// M39 G (docs/specs/m39-living-market.md §G) "Crowded aisle": at the start of a weekly run, each start product's
// category gets `followers` rival copies (0 or 1): a live product of the best-suited rival, built on the player's
// design for the player's segment, at BALANCE.weekly.sprint.follower terms. Pure, no draws (the rival is the one
// with the highest category preference; ties go to the earlier rival).
import { hostFor, newRivalProduct, rivalBuild, rivalIndex, rivalProductName } from '../rivalCore';
import { contentIndex } from '../products';
import type { Balance, DeepReadonly, GameData, GameState, RivalProduct, RivalState, WeeklyMutatorDef } from '../types';

/** Σ start.followers over the mutators, rounded down (0 = no copies). */
export function followersOf(mutators: readonly WeeklyMutatorDef[]): number {
  let n = 0;
  for (const m of mutators) n += m.start.followers ?? 0;
  return Math.max(0, Math.floor(n));
}

/** The rival that copies a `categoryId` product: the highest category preference, else the first active rival. */
function followerFor(rivals: readonly RivalState[], categoryId: string, data: GameData): number {
  const defs = rivalIndex(data).defs;
  let best = -1;
  let bestPref = -1;
  for (let i = 0; i < rivals.length; i++) {
    const r = rivals[i] as RivalState;
    if (r.status !== 'active') continue;
    const pref = defs.get(r.archetype)?.categoryPrefs[categoryId] ?? 0;
    if (pref > bestPref) [best, bestPref] = [i, pref];
  }
  return best;
}

/**
 * Adds the copies to `state` (rival products ids from state.nextId). Each distinct start product category (in
 * product order) gets `count` copies of its first product, each owned by followerFor's rival.
 */
export function addFollowers(state: GameState, count: number, data: GameData, balance: DeepReadonly<Balance>): GameState {
  if (count <= 0 || state.products.length === 0 || state.rivals.length === 0) return state;
  const F = balance.weekly.sprint.follower;
  const K = balance.market;
  const index = contentIndex(data);
  const eraF = state.world.era + state.world.eraProgress;
  const rivals = [...state.rivals];
  let nextId = state.nextId;
  const seen = new Set<string>();
  for (const p of state.products) {
    if (seen.has(p.categoryId)) continue;
    seen.add(p.categoryId);
    const cat = index.categories.get(p.categoryId);
    if (!cat) continue;
    for (let k = 0; k < count; k++) {
      const i = followerFor(rivals, p.categoryId, data);
      if (i < 0) break;
      const r = rivals[i] as RivalState;
      const quality = Math.max(1, p.qualityTarget * F.qualityMult);
      const platformId = cat.hostCategories.length > 0 ? (hostFor(state, r, cat, balance.rivals.arch[r.archetype].ownPlatform, data, K) ?? p.platformId) : null;
      const fresh = newRivalProduct(
        {
          id: `rp-${String(nextId)}`,
          name: rivalProductName(r, cat, null, index.segments.get(p.targetSegmentId) ?? null),
          ownerId: r.id,
          cat,
          targetSegmentId: p.targetSegmentId,
          componentIds: [...p.componentIds],
          model: p.businessModel,
          qualityTarget: quality,
          basePrice: p.price * F.priceMult,
          platformId,
          tick: state.tick,
          readyTick: state.tick,
          copyOf: p.id,
          predecessorId: null,
        },
        balance.products,
        data,
      );
      nextId += 1;
      const build = rivalBuild(fresh.componentIds, eraF, r.modifiers, K, index);
      const copy: RivalProduct = {
        ...fresh,
        status: 'live',
        devProgress: fresh.devRequired,
        quality,
        awareness: Math.min(1, Math.max(K.awarenessMin, p.awareness * F.awarenessMult)),
        launchedTick: state.tick,
        dims: build.dims,
        unitCost: build.unitCost,
        dimsEraF: eraF,
        brand: { consumer: r.reputation.consumer, enterprise: r.reputation.enterprise },
      };
      rivals[i] = {
        ...r,
        products: [...r.products, copy],
        copied: r.copied.includes(p.id) ? r.copied : [...r.copied, p.id],
        stats: { ...r.stats, launched: r.stats.launched + 1, copies: r.stats.copies + 1 },
      };
    }
  }
  return { ...state, nextId, rivals };
}
