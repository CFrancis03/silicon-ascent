// Market screen (docs/specs/market-ui.md): headline, segment table, segment detail, Capacity and Revenue tabs.
// Layout only: all numbers come from selectors; the screen dispatches nothing and holds no game logic.
import { memo, useEffect, useMemo, useState } from 'react';
import { gameData } from '../../../data';
import { capacityUtilization, eraOutlook, isLiveStage, marketHistoryAll, revenueBreakdown, segmentDrift, segmentOverview, segmentViews } from '../../../sim';
import type { GameState, SegmentView } from '../../../sim';
import { Meter } from '../../components/Meter';
import { Tooltip } from '../../components/Tooltip';
import { eraName } from '../../era';
import { fmtPct } from '../../format';
import { useGameStore } from '../../store';
import { useTreeUi } from '../techTree/uiStore';
import { useProductsUi } from '../products/uiStore';
import { useRivalsUi } from '../rivalsUi';
import { More } from '../../view';
import { useView, useViewUi } from '../../viewState';
import { BottomTabs } from './BottomTabs';
import { SegmentDetail } from './SegmentDetail';
import { SegmentTable } from './SegmentTable';
import { marketHeadline } from './headline';
import type { HeadlineSentence } from './headline';
import { buildRows, defaultOrder, defaultSelection } from './rows';
import { useMarketUi } from './uiStore';
import './market.css';

const Headline = memo(function Headline({ sentences, onSelect }: { sentences: HeadlineSentence[]; onSelect: (id: string) => void }) {
  return (
    <p className="mk-headline" data-tour="market-headline" aria-live="polite">
      {sentences.map((s, i) => (
        <span key={i} className="mk-sentence">
          {s.map((part, j) =>
            typeof part === 'string' ? (
              <span key={j}>{part}</span>
            ) : (
              <button key={j} type="button" className="link mk-seg-link" onClick={() => onSelect(part.segmentId)}>
                {part.label}
              </button>
            ),
          )}{' '}
        </span>
      ))}
    </p>
  );
});

/** Keeps the previous value while its serialized form is unchanged, so a memoized child doesn't re-render. */
function useStable<T>(value: T): T {
  const key = JSON.stringify(value);
  const [held, setHeld] = useState({ key, value });
  if (held.key === key) return held.value;
  setHeld({ key, value });
  return value;
}

function EraHeader({ game }: { game: GameState }) {
  const era = game.world.era;
  const name = gameData.eras[era - 1]?.name ?? eraName(era);
  const next = gameData.eras[Math.min(gameData.eras.length, era) ]?.name ?? name;
  const outlook = eraOutlook(game);
  return (
    <div className="screen-head mk-head">
      <h2>Market</h2>
      <Tooltip content={`${fmtPct(game.world.eraProgress)} through the era. Buyer tastes drift toward ${next}. ${outlook.text}`}>
        <span className="mk-era">
          <span>{name}</span>
          <Meter frac={game.world.eraProgress} label="Era progress" />
        </span>
      </Tooltip>
    </div>
  );
}

export function Market() {
  const simple = useView() === 'simple';
  const allRows = useViewUi((s) => s.open['market-all'] ?? false);
  const setOpenUi = useViewUi((s) => s.setOpen);
  const game = useGameStore((s) => s.game) as GameState;
  const setScreen = useGameStore((s) => s.setScreen);
  const stored = useMarketUi((s) => s.selected);
  const select = useMarketUi((s) => s.select);
  const sort = useMarketUi((s) => s.sort);
  const setSort = useMarketUi((s) => s.setSort);
  const tab = useMarketUi((s) => s.tab);
  const setTab = useMarketUi((s) => s.setTab);

  const overview = useMemo(() => segmentOverview(game), [game]);
  const views = useMemo(() => {
    const m = new Map<string, SegmentView>();
    for (const v of segmentViews(game)) m.set(v.id, v);
    return m;
  }, [game]);
  const drift = useMemo(() => segmentDrift(game), [game]);
  const hist = useMemo(() => marketHistoryAll(game), [game.history.market]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => buildRows(game, overview, views, hist), [game, overview, views, hist]);
  const capInfo = useMemo(() => capacityUtilization(game), [game]);
  const rev = useMemo(() => revenueBreakdown(game), [game]);

  const display = useMemo(() => defaultOrder(rows), [rows]);
  const selectedId = stored !== null && rows.some((r) => r.id === stored) ? stored : defaultSelection(display);
  // Remember the default pick, so the selection doesn't jump around when badges change later.
  useEffect(() => {
    if (selectedId !== null && selectedId !== stored) select(selectedId);
  }, [selectedId, stored, select]);
  const selected = rows.find((r) => r.id === selectedId) ?? null;

  const sentences = useStable(
    useMemo(() => {
      const last = game.world.eraHistory[game.world.eraHistory.length - 1];
      return marketHeadline({
        rows,
        liveProducts: game.products.filter((p) => isLiveStage(p.stage)).length,
        developing: game.products.filter((p) => p.stage === 'development').map((p) => p.targetSegmentId),
        eraName: gameData.eras[game.world.era - 1]?.name ?? eraName(game.world.era),
        weeksSinceEra: game.world.era > 1 && last && last.tick > 0 ? game.tick - last.tick : null,
      });
    }, [rows, game.products, game.world, game.tick]),
  );

  const tightChannel = useMemo(() => Object.values(capInfo.channels).reduce((a, b) => (b.utilization > a.utilization ? b : a)).channel, [capInfo]);

  const handlers = useMemo(
    () => ({
      openRival: (id: string) => {
        useRivalsUi.getState().select(id);
        setScreen('rivals');
      },
      openProduct: (id: string) => {
        useProductsUi.getState().select(id);
        setScreen('products');
      },
      design: (categoryId: string, segmentId: string) => {
        useProductsUi.getState().openDesigner(undefined, { categoryId, segmentId });
        setScreen('products');
      },
      showTech: (nodeId: string) => {
        const ui = useTreeUi.getState();
        ui.select(nodeId);
        ui.setTarget(nodeId);
        ui.requestFocus(nodeId);
        setScreen('tech');
      },
    }),
    [setScreen],
  );

  return (
    <div className="mk" data-testid="market-screen">
      <EraHeader game={game} />
      <Headline sentences={simple ? sentences.slice(0, 2) : sentences} onSelect={select} />
      <div className="mk-middle">
        <div className="mk-table" data-tour="market-table">
          <SegmentTable rows={simple && !allRows ? display.filter((r, i) => i < 6 || r.id === selectedId) : rows} selected={selectedId} sort={sort} onSort={setSort} onSelect={select} onOpenRival={handlers.openRival} />
          {simple && !allRows && rows.length > 6 && (
            <button type="button" className="link mk-more" onClick={() => setOpenUi('market-all', true)}>
              +{rows.length - 6} more
            </button>
          )}
        </div>
        {selected && (
          <SegmentDetail
            game={game}
            row={selected}
            view={views.get(selected.id)}
            drift={drift.find((d) => d.segmentId === selected.id)}
            hist={hist[selected.id] ?? null}
            tightChannel={tightChannel}
            onOpenRival={handlers.openRival}
            onOpenProduct={handlers.openProduct}
            onDesign={handlers.design}
            onShowTech={handlers.showTech}
          />
        )}
      </div>
      <More id="market-tabs">
        <div className="mk-tabs-wrap" data-tour="market-tabs">
          <BottomTabs game={game} capInfo={capInfo} rev={rev} hist={hist} tab={tab} onTab={setTab} />
        </div>
      </More>
    </div>
  );
}
