import { Breakdown, Tooltip } from '../../components/Tooltip';
import { weeksLabel } from '../../followNotice';
import type { FollowEntrant, FollowNotice } from '../../followNotice';

function Why({ n }: { n: FollowNotice }) {
  return n.kind === 'incoming' ? (
    <Breakdown
      rows={[
        ['Announced follower', n.rival],
        ['Their product', n.entry],
        ['Channel', n.locked ? 'locked: they get no launch buzz' : 'open'],
      ]}
      total={['May ship in about', weeksLabel(n.weeks)]}
    />
  ) : (
    <Breakdown
      rows={[
        ['Weeks with sales and no competitor', String(n.uncontested)],
        ['Weeks that draw a follower', String(n.trigger)],
      ]}
      total={['A follower may announce within', weeksLabel(n.weeks)]}
    />
  );
}

/** M39 D: the countdown on a product. `compact` is the list row's line; otherwise the detail panel's warning. */
export function FollowCountdown({ notice: n, compact = false }: { notice: FollowNotice; compact?: boolean }) {
  const text =
    n.kind === 'incoming'
      ? compact
        ? `${n.rival} ships in ~${String(n.weeks)} wk`
        : `${n.rival} ships a rival in ~${weeksLabel(n.weeks)}.${n.locked ? ' You locked the channel.' : ''}`
      : compact
        ? `Rivals eyeing: ${String(n.weeks)} wk`
        : `Rivals are eyeing this: a follower may announce within ${weeksLabel(n.weeks)}.`;
  const body = (
    <Tooltip content={<Why n={n} />}>
      <span className="num">{text}</span>
    </Tooltip>
  );
  return compact ? (
    <div className="hint is-warn" data-testid="follow-row">{body}</div>
  ) : (
    <p className="alert alert-warn" role="note" data-testid="follow-notice">{body}</p>
  );
}

/** M39 D: the designer's line for announced followers in the chosen category (the RIVALS column can be off screen). */
export function EntrantsLine({ entrants }: { entrants: FollowEntrant[] }) {
  const first = entrants[0];
  if (!first) return null;
  return (
    <p className="hint is-warn" data-testid="designer-entrants">
      <Tooltip content={<Breakdown rows={entrants.map((e): [string, string] => [`${e.rival}, ${e.entry}`, `may ship in ~${weeksLabel(e.weeks)}`])} total={['Announced followers not yet shipped', String(entrants.length)]} />}>
        <span className="num">
          Announced: {first.rival} enters in ~{weeksLabel(first.weeks)}.{entrants.length > 1 ? ` +${String(entrants.length - 1)} more.` : ''}
        </span>
      </Tooltip>
    </p>
  );
}
