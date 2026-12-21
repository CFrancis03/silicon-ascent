import { useEffect, useMemo, useState } from 'react';
import { gameData } from '../../../data';
import { BALANCE } from '../../../data/balance';
import { DEV_MODES, FEATURE_DIMS, activeEffects, designOptions, draftRevenueEstimate, launchImpact, launchImpactText, marketingPreviewDraft, quoteState, previewProduct, teamTakeCost } from '../../../sim';
import type { CategoryDesignOptions, DevMode, DraftRevenueEstimate, GameState, ProductDesign, ProductPreview, SuccessorPreview } from '../../../sim';
import { Meter } from '../../components/Meter';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtWeeks } from '../../format';
import { useGameStore } from '../../store';
import { AttractivenessTable, ModeTradeoff } from './common';
import { StateOfTheArt } from './StateOfTheArt';
import { MarketingText } from './ProductDetail';
import { MODEL_LABEL, MODE_INFO, cap, dedupeHosts, defaultTeam, priceUnit, qualityShortfall } from './labels';
import { PRODUCT_ROLES, assignmentLabel } from '../people/assignment';
import { useProductsUi } from './uiStore';
import { useAdvisorStage } from '../../advisor/stage';
import { followEntrants } from '../../followNotice';
import { EntrantsLine } from './FollowCountdown';

const P = BALANCE.products;

/** Sensible defaults for a category. Pure. */
function defaultsFor(opt: CategoryDesignOptions, prev?: Partial<ProductDesign>): ProductDesign {
  const model = opt.businessModels.find((m) => m.unlocked)?.model ?? opt.businessModels[0]?.model ?? 'oneTime';
  const seg = opt.segments.find((s) => s.targetable && s.buysCategory) ?? opt.segments[0];
  return {
    name: prev?.name || opt.name,
    categoryId: opt.id,
    componentIds: opt.slots.filter((s) => s.required && s.components[0]).map((s) => s.components[0]?.id as string),
    qualityTarget: prev?.qualityTarget ?? 50,
    price: opt.refPrice,
    businessModel: model,
    targetSegmentId: seg?.id ?? '',
    marketingBudget: prev?.marketingBudget ?? 0,
    platformId: opt.platforms ? (opt.platforms[0]?.id ?? null) : null,
    devMode: prev?.devMode ?? 'normal',
  };
}

function useSnapshot(game: GameState): GameState {
  // The preview only needs refreshing when the draft changes or the market has moved on (once a quarter).
  const bucket = Math.floor(game.tick / 13);
  // E3: at tick 0 no market or staff pass has run, so quotes read $0 and 0 RP: quote against the state one step on.
  const [snap, setSnap] = useState(() => ({ bucket, game: quoteState(game) }));
  if (snap.bucket !== bucket) setSnap({ bucket, game });
  return snap.game;
}

function Num({ label, value, onChange, min, step, width = 110 }: { label: string; value: number; onChange: (n: number) => void; min: number; step: number; width?: number }) {
  return (
    <label className="field">
      {label}
      <input type="number" aria-label={label} min={min} step={step} value={Number.isFinite(value) ? value : ''} style={{ width }} onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))} />
    </label>
  );
}

/** "Not unlocked yet." is a dead end; name the technology that unlocks the category (Tech Tree). */
function lockedReason(o: { id: string; reason: string | null }): string {
  if (o.reason !== 'Not unlocked yet.') return o.reason ?? '';
  const node = gameData.techTree.find((n) => n.effects.some((e) => e.kind === 'unlockCategory' && e.categoryId === o.id));
  return node ? `research "${node.name}" in the Tech Tree (era ${String(node.era)}).` : o.reason;
}

/** F8: launching a new version retires the old one; show what carries over and v1 now against v2 at launch. */
function SuccessorBox({ s, preview, est }: { s: SuccessorPreview; preview: ProductPreview; est: DraftRevenueEstimate | null }) {
  const v2Features = FEATURE_DIMS.reduce((n, d) => n + preview.dims[d], 0);
  const pct = String(Math.round(s.migrationFrac * 100));
  const ramp = est ? `${fmtMoney(est.week1)} -> ${fmtMoney(est.afterRamp)}` : '-';
  // M26 M1: like with like. Both estimates come from the same market-path estimator; actual revenue has its own row.
  const rows: [string, string, string, string][] = [
    ['Quality', s.v1.quality.toFixed(0), preview.estQuality.toFixed(0), 'v2 launch quality is an estimate from your team and mode.'],
    ['Feature points', s.v1.featureTotal.toFixed(0), v2Features.toFixed(0), 'Sum of the feature scores, with obsolescence applied to the components.'],
    ['Unit cost', fmtMoney(s.v1.unitCost), fmtMoney(preview.unitCost), 'Component cost per unit at today\'s prices.'],
    ['Awareness', fmtPct(s.v1.awareness), fmtPct(s.carriedAwareness), `v1 awareness x ${String(s.migrationFrac)} (BALANCE.products.migrationFrac).`],
    [
      'Est. revenue / wk',
      fmtMoney(est?.predecessor?.estimate ?? 0),
      ramp,
      `Same estimate for both: every segment that buys it, units x price, capped by fulfillment capacity, on today's market. v1: next week. v2: launch week -> week ${String(est?.rampWeeks ?? 0)}, with v1 retired.`,
    ],
    ['Revenue last week (actual)', fmtMoney(est?.predecessor?.lastWeek ?? s.v1.revenue), '-', 'What v1 really sold last week (platform fees not included).'],
  ];
  return (
    <section className="successor-box" aria-label="Retiring the old version">
      <p className="alert alert-warn" role="note">
        Launching this retires <strong>{s.predecessorName}</strong>. About {pct}% of its awareness and buyers move over to the new version; the rest is lost.
      </p>
      <table className="data-table" aria-label="Old version now against new version at launch">
        <thead>
          <tr><th>Measure</th><th>{s.predecessorName} now</th><th>New version at launch</th></tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b, why]) => (
            <tr key={label}>
              <td className="muted">{label}</td>
              <td className="num">{a}</td>
              <td><Tooltip content={why}><span className="num">{b}</span></Tooltip></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Designer({ versionOf }: { versionOf: string | null }) {
  const game = useGameStore((s) => s.game) as GameState;
  const dispatch = useGameStore((s) => s.dispatch);
  const select = useProductsUi((s) => s.select);
  const close = useProductsUi((s) => s.closeDesigner);
  const snap = useSnapshot(game);
  const options = useMemo(() => designOptions(snap), [snap]);
  const base = versionOf ? game.products.find((p) => p.id === versionOf) : undefined;

  // M31: Go from "no product" opens the designer with the advisor's starter design (nothing is started until Start).
  const stagedDesign = versionOf ? undefined : useAdvisorStage.getState().staged?.fix.find((f) => f.type === 'designProduct');
  useEffect(() => {
    if (stagedDesign) useAdvisorStage.getState().clear();
  }, [stagedDesign]);
  const [draft, setDraft] = useState<ProductDesign>(() => {
    if (stagedDesign) return stagedDesign.design;
    const preset = base ? null : useProductsUi.getState().preset;
    const presetOpt = preset ? options.find((o) => o.id === preset.categoryId && o.available) : undefined;
    const first = (base ? options.find((o) => o.id === base.categoryId) : (presetOpt ?? options.find((o) => o.available))) ?? options[0];
    if (!first) throw new Error('no categories');
    const d = defaultsFor(first, base ? { name: `${base.name} ${String(base.version.major + 1)}`, qualityTarget: base.qualityTarget, marketingBudget: base.marketingBudget, devMode: base.devMode } : undefined);
    const seg = presetOpt && preset?.segmentId ? presetOpt.segments.find((s) => s.id === preset.segmentId && s.targetable) : undefined;
    if (seg) d.targetSegmentId = seg.id;
    return base ? { ...d, componentIds: [...base.componentIds], businessModel: base.businessModel, targetSegmentId: base.targetSegmentId, platformId: base.platformId, price: base.price } : d;
  });
  const [team, setTeam] = useState<string[]>(() => {
    // A new version starts with the old version's team (they stay assigned to it until reassigned here).
    const prev = base ? game.company.staff.filter((e) => e.assignment.kind === 'product' && e.assignment.productId === base.id).map((e) => e.id) : [];
    if (stagedDesign?.team) return [...stagedDesign.team];
    return prev.length > 0 ? prev : defaultTeam(game);
  });

  const opt = options.find((o) => o.id === draft.categoryId);
  const set = (patch: Partial<ProductDesign>): void => setDraft((d) => ({ ...d, ...patch }));
  const pickCategory = (id: string): void => {
    const o = options.find((x) => x.id === id);
    if (o?.available) setDraft((d) => defaultsFor(o, { ...d, name: d.name === opt?.name ? '' : d.name }));
  };
  const setComponent = (slotId: string, compId: string | null): void => {
    if (!opt) return;
    const slot = opt.slots.find((s) => s.id === slotId);
    const others = draft.componentIds.filter((id) => !slot?.components.some((c) => c.id === id));
    set({ componentIds: compId ? [...others, compId] : others });
  };

  const preview = useMemo(() => previewProduct(snap, draft, undefined, team, versionOf), [snap, draft, team, versionOf]);
  const marketing = useMemo(() => (Number.isFinite(draft.marketingBudget) ? marketingPreviewDraft(snap, draft, preview.estQuality, draft.marketingBudget) : null), [snap, draft, preview.estQuality]);
  const staff = game.company.staff.filter((e) => PRODUCT_ROLES.includes(e.role));
  const hasEngineer = staff.some((e) => team.includes(e.id) && e.role === 'engineer');
  const targetRow = preview.attractiveness.find((a) => a.isTarget);
  const revenue = useMemo(() => draftRevenueEstimate(snap, draft, preview.estQuality, versionOf), [snap, draft, preview.estQuality, versionOf]);
  const lastWeek = revenue?.weeks[revenue.weeks.length - 1];
  const takeState = game.tick === 0 ? snap : game;
  const take = useMemo(() => teamTakeCost(takeState, team, versionOf ?? undefined), [takeState, team, versionOf]);
  // E4: a launch into a full channel shares it pro rata and takes sales from the products already on it.
  const impactText = useMemo(
    () => launchImpactText(launchImpact(snap, draft.categoryId, draft.businessModel, lastWeek?.demand ?? 0, versionOf ?? null)),
    [snap, draft.categoryId, draft.businessModel, lastWeek?.demand, versionOf],
  );
  const targetSeg = opt?.segments.find((s) => s.id === draft.targetSegmentId);
  // M39 D: from the live game, not the quarterly preview snapshot, so the countdown stays current.
  const entrants = useMemo(() => followEntrants(game, draft.categoryId), [game, draft.categoryId]);

  const warnings: string[] = [];
  if (targetSeg && !targetSeg.buysCategory) warnings.push(`${targetSeg.name} does not buy ${opt?.name ?? 'this category'}; pick a segment that does.`);
  if (opt?.platforms && opt.platforms.length === 0) warnings.push(`A ${opt.name} must run on a live platform, and none exists yet. Launch one (or wait for a rival's) first.`);
  if (preview.estWeeks === null) warnings.push('No engineers on the team: nothing would get built. Pick a team below.');
  if (draft.price > preview.refPrice * 3 && preview.refPrice > 0) warnings.push('Price is over 3x the era reference; expect almost no share.');
  const noTeam = team.length === 0;
  const noEngineer = !noTeam && !hasEngineer;
  const blocked = noTeam || noEngineer || preview.error !== null || (targetSeg ? !targetSeg.buysCategory : false);

  const start = (): void => {
    const action = versionOf
      ? ({ type: 'newVersion', productId: versionOf, design: draft, team } as const)
      : ({ type: 'designProduct', design: draft, team } as const);
    const nextId = `prod-${String(game.nextId)}`;
    if (dispatch(action)) {
      close();
      select(nextId);
    }
  };

  return (
    <section className="panel designer" aria-label="New product designer" data-tour="designer">
      <div className="screen-head">
        <h3>{versionOf ? `New version of ${base?.name ?? versionOf}` : 'New product'}</h3>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
      <div className="designer-cols">
        <div>
          <fieldset>
            <legend>Category</legend>
            <div className="opt-list" role="radiogroup" aria-label="Category">
              {options.map((o) => (
                <label key={o.id} className={o.available && (!versionOf || o.id === base?.categoryId) ? '' : 'is-off'}>
                  <input type="radio" name="category" checked={draft.categoryId === o.id} disabled={!o.available || (!!versionOf && o.id !== base?.categoryId)} onChange={() => pickCategory(o.id)} />
                  <span>
                    {o.name} <span className="muted">({o.kind})</span>
                    {!o.available && <span className="muted"> - locked: {lockedReason(o)}</span>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {opt && (
            <>
              <label className="field">
                Name
                <input type="text" value={draft.name} maxLength={P.maxNameLength} onChange={(e) => set({ name: e.target.value })} aria-label="Product name" />
              </label>

              {opt.slots.map((slot) => (
                <fieldset key={slot.id}>
                  <legend>
                    Component: {slot.id} {slot.required ? '(required)' : '(optional)'}
                  </legend>
                  <div className="opt-list">
                    {!slot.required && (
                      <label>
                        <input type="radio" name={`slot-${slot.id}`} checked={!draft.componentIds.some((id) => slot.components.some((c) => c.id === id))} onChange={() => setComponent(slot.id, null)} />
                        None
                      </label>
                    )}
                    {slot.components.length === 0 && <span className="hint">{slot.required ? 'No unlocked component for this slot yet. Research one in the Tech Tree.' : 'None unlocked yet.'}</span>}
                    {slot.components.map((c) => (
                      <label key={c.id}>
                        <input type="radio" name={`slot-${slot.id}`} checked={draft.componentIds.includes(c.id)} onChange={() => setComponent(slot.id, c.id)} />
                        <Tooltip
                          content={
                            <Breakdown
                              rows={[
                                ['Era', String(c.era)],
                                ['Obsolescence factor', c.obsFactor.toFixed(2)],
                                ['Build difficulty', c.difficulty.toFixed(1)],
                                ['Unit cost', fmtMoneyExact(c.unitCost)],
                                ...FEATURE_DIMS.filter((d) => c.scores[d]).map((d): [string, string] => [cap(d), String(c.scores[d])]),
                              ]}
                            />
                          }
                        >
                          <span>{c.name}</span>
                        </Tooltip>
                        <span className="muted">
                          {FEATURE_DIMS.filter((d) => c.scores[d]).map((d) => `${d} ${String(c.scores[d])}`).join(', ')}
                          {c.obsFactor < 0.95 ? ` (aging: x${c.obsFactor.toFixed(2)})` : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}

              <fieldset>
                <legend>Market</legend>
                <label className="field">
                  Target segment
                  <select value={draft.targetSegmentId} onChange={(e) => set({ targetSegmentId: e.target.value })}>
                    {opt.segments.map((s) => (
                      <option key={s.id} value={s.id} disabled={!s.targetable}>
                        {s.name} ({fmtMoney(s.weeklySpend)}/wk{!s.buysCategory ? ', does not buy this' : ''}
                        {!s.targetable ? ', locked: research to unlock' : ''})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Business model
                  <select value={draft.businessModel} onChange={(e) => set({ businessModel: e.target.value as ProductDesign['businessModel'] })}>
                    {opt.businessModels.map((m) => (
                      <option key={m.model} value={m.model} disabled={!m.unlocked}>
                        {MODEL_LABEL[m.model]}
                        {!m.unlocked ? ' (locked: research to unlock)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {opt.platforms && (
                  <label className="field">
                    Host platform
                    <select value={draft.platformId ?? ''} onChange={(e) => set({ platformId: e.target.value || null })}>
                      {opt.platforms.length === 0 && <option value="">No live platform yet</option>}
                      {dedupeHosts(opt.platforms, draft.platformId).map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.ownerName}, base {fmtNum(h.installedBase)}, fee {fmtPct(h.feeRate)})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </fieldset>

              <fieldset>
                <legend>Targets</legend>
                <label className="field">
                  Quality target: <span className="num" data-plain="">{draft.qualityTarget}</span> (more = more dev work)
                  <input type="range" min={P.qualityTargetMin} max={P.qualityTargetMax} step={1} value={draft.qualityTarget} onChange={(e) => set({ qualityTarget: Number(e.target.value) })} aria-label="Quality target" />
                </label>
                <Num label={`Price ${priceUnit(draft.businessModel)} ($); reference ${fmtMoneyExact(preview.refPrice)}`} value={draft.price} min={0} step={draft.price >= 100 ? 10 : 1} onChange={(n) => set({ price: n })} />
                <Num label="Marketing ($/week once live)" value={draft.marketingBudget} min={0} step={500} onChange={(n) => set({ marketingBudget: n })} />
                {marketing && <p className="hint" aria-label="Marketing preview"><MarketingText m={marketing} draft /></p>}
                <div className="seg-btns" role="group" aria-label="Development mode">
                  {DEV_MODES.map((m: DevMode) => (
                    <Tooltip key={m} content={<ModeTradeoff mode={m} />}>
                      <button type="button" aria-pressed={draft.devMode === m} onClick={() => set({ devMode: m })}>
                        {MODE_INFO[m].label}
                      </button>
                    </Tooltip>
                  ))}
                </div>
                <p className="hint">{MODE_INFO[draft.devMode].text}</p>
              </fieldset>

              <fieldset>
                <legend>Team (anyone can be pulled in; they are reassigned when you start)</legend>
                {staff.length === 0 && <p className="hint">Nobody to put on a team. Hire engineers in Company / People.</p>}
                <div className="opt-list">
                  {staff.map((e) => (
                    <label key={e.id}>
                      <input type="checkbox" checked={team.includes(e.id)} onChange={(ev) => setTeam((t) => (ev.target.checked ? [...t, e.id] : t.filter((x) => x !== e.id)))} />
                      {e.name} ({e.role}, skill {Math.round(e.skill)}) - now: {assignmentLabel(game, e.assignment, e.role)}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </div>

        <aside aria-label="Quote" data-tour="designer-quote">
          <h4 className="panel-title">Live quote</h4>
          {preview.error && (
            <p className="error-box" role="alert">
              {preview.error}
            </p>
          )}
          {warnings.map((w) => (
            <p key={w} className="hint is-warn">
              {w}
            </p>
          ))}
          <div className="detail-grid" data-testid="quote">
            <div className="kpi">
              <span className="kpi-label">Dev weeks</span>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Dev points required', fmtNum(preview.devRequired)],
                      ['Team engineers', String(preview.team.engineers)],
                      ['Raw DP output / wk', fmtNum(preview.team.dpRaw, 2)],
                      ['Mode', MODE_INFO[draft.devMode].label],
                    ]}
                    total={['Weeks to launch', preview.estWeeks === null ? 'never' : fmtWeeks(preview.estWeeks)]}
                  />
                }
              >
                <span className="kpi-value num">{preview.estWeeks === null ? '-' : fmtWeeks(preview.estWeeks)}</span>
              </Tooltip>
            </div>
            <div className="kpi">
              <span className="kpi-label">Launch quality</span>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Quality target', String(draft.qualityTarget)],
                      ['Design coverage (designers)', fmtPct(preview.coverage)],
                      ['Designers on team', String(preview.team.designers)],
                      ['Mode', `${String(P.modeQuality[draft.devMode])}`],
                      ['Tech debt', `-${fmtPct(game.company.debtRatio)} ratio x ${String(P.debtQualityK)}`],
                    ]}
                    total={['Estimated', preview.estQuality.toFixed(0)]}
                  />
                }
              >
                <span className="kpi-value num">{preview.estQuality.toFixed(0)}</span>
              </Tooltip>
              {qualityShortfall(preview, draft.qualityTarget, game.company.debtRatio) !== null && (
                <span className="hint is-warn" data-testid="quality-shortfall">{qualityShortfall(preview, draft.qualityTarget, game.company.debtRatio)}</span>
              )}
            </div>
            <div className="kpi">
              <span className="kpi-label">Unit cost</span>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Components x era cost decline x tech discounts (incl. active event cost multipliers)', fmtMoneyExact(preview.unitCost)],
                      ...activeEffects(game).filter((e) => e.key === 'unitCost').map((e): [string, string] => [`Active event: ${e.title} (${e.valueText})`, 'included above']),
                      ['Price', fmtMoneyExact(draft.price)],
                      ['Effective price (model)', fmtMoneyExact(preview.effectivePrice)],
                    ]}
                    total={['Unit margin before fulfillment (price - unit cost)', fmtMoneyExact(preview.unitMargin)]}
                  />
                }
              >
                <span className="kpi-value num">{fmtMoney(preview.unitCost)}</span>
              </Tooltip>
              <span className="hint">unit margin {fmtMoney(preview.unitMargin)} before fulfillment</span>
            </div>
            <div className="kpi" data-testid="quote-revenue">
              <span className="kpi-label">Est. revenue / wk</span>
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Launch week', fmtMoneyExact(revenue?.week1 ?? 0)],
                      [`Week ${String(revenue?.rampWeeks ?? 0)} awareness`, fmtPct(lastWeek?.awareness ?? 0)],
                      ['Target segment share then', fmtPct(lastWeek?.targetShare ?? 0, 2)],
                      ['Demand then (all segments that buy it)', fmtMoneyExact(lastWeek?.demand ?? 0)],
                      [`Fulfilled (${preview.channel} capacity)`, fmtPct(lastWeek?.fill ?? 1)],
                      ['At typical awareness, target share', fmtPct(targetRow?.shareAtRefAwareness ?? 0, 2)],
                    ]}
                    total={[`Revenue in week ${String(revenue?.rampWeeks ?? 0)}`, fmtMoneyExact(revenue?.afterRamp ?? 0)]}
                  />
                }
              >
                <span className="kpi-value num">{fmtMoney(revenue?.afterRamp ?? 0)}</span>
              </Tooltip>
              <span className="hint">
                week 1 about {fmtMoney(revenue?.week1 ?? 0)}, about {fmtMoney(revenue?.afterRamp ?? 0)} after {String(revenue?.rampWeeks ?? 0)} weeks
                {preview.successor ? ` (starts at ${fmtPct(preview.successor.carriedAwareness)} awareness, carried over from v1)` : ' as awareness builds; marketing lifts it'}
                {lastWeek && lastWeek.fill < 0.995 ? `. Capped by ${preview.channel} capacity: only ${fmtPct(lastWeek.fill)} of demand is served` : ''}
              </span>
            </div>
          </div>
          <p className={`hint${(take.fromResearch > 0 && take.rpAfter < take.rpNow) || take.coordinators > 0 ? ' is-warn' : ''}`} data-testid="quote-team-cost">
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['RP / week now (all research)', take.rpNow.toFixed(1)],
                    ['Team members leaving research', String(take.fromResearch)],
                    ['Team members changing team', String(take.moving)],
                    ['Passive RP / week they add on the product', `+${take.passiveGain.toFixed(1)}`],
                    ['Ramp after a team change', `${String(take.rampWeeks)} wk at reduced output`],
                  ]}
                  total={['RP / week once they have moved', take.rpAfter.toFixed(1)]}
                />
              }
            >
              {take.moving === 0 ? (
                <span>Nobody changes team: research stays at {take.rpNow.toFixed(1)} RP/wk.</span>
              ) : (
                <span>
                  Research {take.rpNow.toFixed(1)} -&gt; {take.rpAfter.toFixed(1)} RP/wk
                  {take.fromResearch > 0
                    ? ` (${String(take.fromResearch)} of this team leave research${take.passiveGain > 0 ? `; +${take.passiveGain.toFixed(1)} RP/wk passive on the product${take.rpAfter >= take.rpNow ? ', so no RP is lost' : ''}` : ''})`
                    : ''}
                  ; {String(take.moving)} {take.moving === 1 ? 'person ramps' : 'people ramp'} for {String(take.rampWeeks)} wk.
                </span>
              )}
            </Tooltip>
            {take.coordinators > 0 && (
              <>
                {' '}
                {String(take.coordinators)} {take.coordinators === 1 ? 'manager coordinates' : 'managers coordinate'} the company team (sales, marketing, support, ops): taking them puts about {fmtMoney(take.revenueAtRisk)}/wk of revenue at risk.
              </>
            )}
          </p>
          {impactText !== '' && (
            <p className="hint is-warn" data-testid="quote-channel-impact">
              {impactText}
            </p>
          )}
          {preview.successor && <SuccessorBox s={preview.successor} preview={preview} est={revenue} />}
          <h4 className="panel-title">Feature profile</h4>
          {FEATURE_DIMS.filter((d) => preview.dims[d] > 0).map((d) => (
            <div className="meter-row" key={d}>
              <span>{cap(d)}</span>
              <Meter frac={preview.dims[d] / 100} label={d} />
              <Tooltip content={<Breakdown rows={[['Components chosen', String(draft.componentIds.length)], ['Quality target', String(draft.qualityTarget)]]} total={[`${cap(d)} score (0-100)`, preview.dims[d].toFixed(1)]} />}>
                <span className="num">{preview.dims[d].toFixed(0)}</span>
              </Tooltip>
            </div>
          ))}
          <h4 className="panel-title">Attractiveness vs the current pool</h4>
          {targetRow && <StateOfTheArt game={snap} draft={draft} row={targetRow} />}
          <EntrantsLine entrants={entrants} />
          <div className="table-scroll"><AttractivenessTable rows={preview.attractiveness} entrants={entrants} /></div>
          <div className="action-row" style={{ marginTop: 10 }}>
            <button type="button" className="primary" onClick={start} disabled={blocked}>
              Start development
            </button>
            {impactText !== '' && !blocked && (
              <span className="hint is-warn" data-testid="launch-channel-impact">
                {impactText}
              </span>
            )}
            {blocked && <span className="hint is-bad">{preview.error ?? (noTeam ? 'Select at least one team member.' : noEngineer ? 'Select at least one engineer: nothing gets built without one.' : 'Fix the issues above to continue.')}</span>}
          </div>
        </aside>
      </div>
    </section>
  );
}
