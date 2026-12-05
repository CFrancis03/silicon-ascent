import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

export interface TabItem {
  id: string;
  label: ReactNode;
  /** Small count or note after the label. */
  badge?: ReactNode;
  disabled?: boolean;
  /** Tutorial anchor (`data-tour`) on the tab button. */
  tour?: string;
  content: ReactNode;
}

/**
 * Tabs with the WAI-ARIA tabs pattern: one tab stop, arrow keys / Home / End move and activate.
 * Only the active panel is rendered. Controlled when `value` is given.
 */
export function Tabs({
  items,
  label,
  value,
  defaultValue,
  onChange,
  className,
}: {
  items: readonly TabItem[];
  /** Accessible name of the tab list. */
  label: string;
  /** `null` = no tab selected and no panel shown (a collapsed tab bar). */
  value?: string | null;
  defaultValue?: string;
  onChange?: (id: string) => void;
  className?: string;
}) {
  const uid = useId();
  const [inner, setInner] = useState(defaultValue ?? items.find((t) => !t.disabled)?.id ?? '');
  const current = value === undefined ? inner : value;
  const activeItem = current === null ? undefined : (items.find((t) => t.id === current) ?? items.find((t) => !t.disabled));
  const firstEnabled = items.find((t) => !t.disabled)?.id;
  const refs = useRef(new Map<string, HTMLButtonElement>());

  const select = (id: string) => {
    if (value === undefined) setInner(id);
    onChange?.(id);
  };
  const onKey = (e: KeyboardEvent) => {
    const enabled = items.filter((t) => !t.disabled);
    const at = enabled.findIndex((t) => t.id === activeItem?.id);
    let next: TabItem | undefined;
    if (e.key === 'ArrowRight') next = enabled[(at + 1) % enabled.length];
    else if (e.key === 'ArrowLeft') next = enabled[(at - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') next = enabled[0];
    else if (e.key === 'End') next = enabled[enabled.length - 1];
    if (!next) return;
    e.preventDefault();
    select(next.id);
    refs.current.get(next.id)?.focus();
  };
  const tabId = (id: string) => `${uid}-tab-${id}`;
  const panelId = (id: string) => `${uid}-panel-${id}`;

  return (
    <div className={`tabs ${className ?? ''}`}>
      <div className="tab-list" role="tablist" aria-label={label} onKeyDown={onKey}>
        {items.map((t) => {
          const on = t.id === activeItem?.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                if (el) refs.current.set(t.id, el);
                else refs.current.delete(t.id);
              }}
              type="button"
              role="tab"
              id={tabId(t.id)}
              aria-selected={on}
              aria-controls={on ? panelId(t.id) : undefined}
              tabIndex={on || (activeItem === undefined && t.id === firstEnabled) ? 0 : -1}
              disabled={t.disabled}
              data-tour={t.tour}
              className={`tab${on ? ' is-active' : ''}`}
              onClick={() => select(t.id)}
            >
              {t.label}
              {t.badge !== undefined && <span className="tab-badge">{t.badge}</span>}
            </button>
          );
        })}
      </div>
      {activeItem && (
        <div className="tab-panel" role="tabpanel" id={panelId(activeItem.id)} aria-labelledby={tabId(activeItem.id)}>
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
