import { useId, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * A titled section that folds. The header is a button (aria-expanded); `summary` stays visible when closed,
 * so a folded section still shows its headline number. Controlled when `open` is given.
 */
export function Collapsible({
  title,
  summary,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  headingLevel = 3,
  children,
}: {
  title: ReactNode;
  summary?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  headingLevel?: 2 | 3 | 4;
  children: ReactNode;
}) {
  const uid = useId();
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  const toggle = () => {
    if (open === undefined) setInner(!isOpen);
    onOpenChange?.(!isOpen);
  };
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3' | 'h4';
  return (
    <section className={`collapsible${isOpen ? ' is-open' : ''} ${className ?? ''}`}>
      <div className="collapsible-head">
        <Heading className="collapsible-title">
          <button type="button" aria-expanded={isOpen} aria-controls={`${uid}-body`} onClick={toggle}>
            <span className="collapsible-caret" aria-hidden="true">
              ▸
            </span>
            {title}
          </button>
        </Heading>
        {summary !== undefined && <div className="collapsible-summary">{summary}</div>}
      </div>
      <div className="collapsible-body" id={`${uid}-body`} hidden={!isOpen}>
        {isOpen && children}
      </div>
    </section>
  );
}
