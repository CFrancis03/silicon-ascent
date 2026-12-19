import { useEffect, useMemo } from 'react';
import { gameData } from '../../../data';
import { useGameStore } from '../../store';
import { ListView } from './ListView';
import { QueuePanel } from './QueuePanel';
import { SidePanel } from './SidePanel';
import { describeEffect, nodeMatches, searchText } from './effects';
import { computeViews, costOf, firstAvailable, nextMatch, pathTo } from './model';
import { TreeView } from './TreeView';
import { fmtNum } from '../../format';
import { useTreeUi } from './uiStore';

const NO_IDS: ReadonlySet<string> = new Set();

export function TechTree() {
  const data = gameData;
  // Only the research slice, era and difficulty drive node status; the rest of the tick never re-renders the tree.
  const research = useGameStore((s) => s.game?.research);
  const era = useGameStore((s) => s.game?.world.era);
  const rpRate = useGameStore((s) => s.game?.company.rpRate);
  const view = useTreeUi((s) => s.view);
  const minimap = useTreeUi((s) => s.minimap);
  const search = useTreeUi((s) => s.search);
  const setSearch = useTreeUi((s) => s.setSearch);
  const requestFocus = useTreeUi((s) => s.requestFocus);
  const selected = useTreeUi((s) => s.selected);
  const target = useTreeUi((s) => s.target);

  const game = useGameStore.getState().game;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const views = useMemo(() => (game ? computeViews(game, data) : new Map()), [research, era, data]);
  void rpRate;
  const queue = research?.queue;
  const queuePos = useMemo(() => new Map((queue ?? []).map((id, i) => [id, i + 1] as const)), [queue]);
  // Current price of every node: changes only when something is bought, the era moves or a modifier changes.
  const purchased = research?.purchasedCount;
  const costs = useMemo(() => {
    const m = new Map<string, string>();
    const g = useGameStore.getState().game;
    if (g) for (const n of data.techTree) m.set(n.id, fmtNum(costOf(g, n).total, 1));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, purchased, era, research?.modifiers, research?.observed]);

  // L switches between the tree and the list from anywhere on this screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'l') return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (useGameStore.getState().helpOpen) return;
      const ui = useTreeUi.getState();
      ui.setView(ui.view === 'tree' ? 'list' : 'tree');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const texts = useMemo(
    () => data.techTree.map((n) => ({ id: n.id, type: n.type, text: searchText(n.name, n.effects.map((e) => describeEffect(e, data)), n.discipline, n.type) })),
    [data],
  );
  const matchList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return texts.filter((t) => nodeMatches(t.text, t.type, q)).map((t) => t.id);
  }, [texts, search]);
  const matches = useMemo(() => (matchList ? new Set(matchList) : null), [matchList]);

  // Pan to the first match you can research now (locked ones only when nothing else matches); changes in the research
  // slice alone do not re-pan.
  useEffect(() => {
    const g = useGameStore.getState().game;
    const v = g && matchList ? computeViews(g, data) : null;
    const first = matchList ? firstAvailable(matchList, (id) => v?.get(id)?.status) : undefined;
    if (first) requestFocus(first);
  }, [matchList, requestFocus, data]);

  // pathTo depends on what is owned or locked and on the era; recompute on those, not on every tick's research object.
  const purchasedCount = research?.purchasedCount;
  const lockedCount = research ? Object.keys(research.locked).length : 0;
  const pathIds = useMemo(() => {
    if (!target || !game) return NO_IDS;
    const p = pathTo(game, data, target);
    return p ? new Set(p.nodes) : NO_IDS;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, purchasedCount, lockedCount, era, data]);

  if (!game) return null;
  return (
    <div className="tech-tree">
      <div className="tt-toolbar panel">
        <h2 className="tt-title">Tech Tree</h2>
        <label className="tt-search" data-tour="tech-search">
          <span className="muted">Search</span>{' '}
          <input
            type="search"
            value={search}
            placeholder="Name or effect"
            aria-label="Search technologies"
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matchList && matchList.length > 0) {
                const ui = useTreeUi.getState();
                const cur = matchList.indexOf(ui.focus?.id ?? '');
                const id = nextMatch(matchList, cur, e.shiftKey);
                if (id) {
                  ui.select(id);
                  requestFocus(id);
                }
              }
            }}
          />
        </label>
        <div className="tt-viewtoggle" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'tree'} onClick={() => useTreeUi.getState().setView('tree')}>Tree</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => useTreeUi.getState().setView('list')}>List<kbd className="detail-only"> L</kbd></button>
        </div>
        {view === 'tree' && (
          <button type="button" className="detail-only" aria-pressed={minimap} onClick={() => useTreeUi.getState().setMinimap(!minimap)}>Minimap</button>
        )}
        <span className={`muted${matchList ? '' : ' detail-only'}`} role="status">
          {matchList ? `${String(matchList.length)} match${matchList.length === 1 ? '' : 'es'} (Enter opens it, Shift+Enter for the next)` : `${String(data.techTree.length)} technologies`}
        </span>
        {target && (
          <span className="tt-target">
            Target: <strong>{data.techTree.find((n) => n.id === target)?.name}</strong>{' '}
            <button type="button" onClick={() => useTreeUi.getState().setTarget(null)}>Clear</button>
          </span>
        )}
      </div>
      <div className="tt-body">
        {view === 'tree' ? (
          <TreeView data={data} views={views} costs={costs} queuePos={queuePos} matches={matches} pathIds={pathIds} era={era ?? 1} />
        ) : (
          <ListView data={data} views={views} matches={matches} pathIds={pathIds} />
        )}
        <aside className="tt-aside" data-tour="tech-side-panel">
          {selected && <SidePanel game={game} data={data} views={views} id={selected} />}
          <QueuePanel game={game} data={data} />
        </aside>
      </div>
    </div>
  );
}
