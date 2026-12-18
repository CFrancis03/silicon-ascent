// The computed effect lines under an event or offer choice (M24 F4, M29 E5): the same list for both dialogs.
import { Breakdown, Tooltip } from './Tooltip';

const PREVIEW_TIP = (
  <Breakdown
    rows={[
      ['Source', 'this effect applied to your current values'],
      ['Percent changes', 'multiply the current value (x1.3 = +30% of current, not +30 points)'],
      ['Harmful effects', 'are scaled by your difficulty'],
      ['Chance outcomes', 'are not rolled until you choose'],
    ]}
  />
);

export function EffectPreview({ lines, label }: { lines: readonly string[] | undefined; label: string }) {
  if (!lines || lines.length === 0) return null;
  return (
    <ul className="event-preview" aria-label={`What "${label}" changes`}>
      {lines.map((line) => (
        <li key={line}>
          <Tooltip content={PREVIEW_TIP}><span className="num">{line}</span></Tooltip>
        </li>
      ))}
    </ul>
  );
}
