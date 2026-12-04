import { useId, useState } from 'react';
import type { ReactNode } from 'react';

interface TooltipProps {
  /** The breakdown shown in the bubble. */
  content: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Keyboard-accessible tooltip: shows on hover and focus, hides on blur or Escape. */
export function Tooltip({ content, children, className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className={`tooltip-host ${className ?? ''}`}
      tabIndex={0}
      data-derived=""
      aria-describedby={open ? id : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      {children}
      {open && (
        <span role="tooltip" id={id} className="tooltip-bubble">
          {content}
        </span>
      )}
    </span>
  );
}

/** Rows for a tooltip breakdown table. */
export function Breakdown({ rows, total }: { rows: [label: string, value: string][]; total?: [string, string] }) {
  return (
    <span className="breakdown">
      {rows.map(([label, value]) => (
        <span className="breakdown-row" key={label}>
          <span>{label}</span>
          <span className="num">{value}</span>
        </span>
      ))}
      {total && (
        <span className="breakdown-row breakdown-total">
          <span>{total[0]}</span>
          <span className="num">{total[1]}</span>
        </span>
      )}
    </span>
  );
}
