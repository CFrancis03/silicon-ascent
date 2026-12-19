import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { placeBubble, TOOLTIP_CLOSE_MS, TOOLTIP_OPEN_MS, useTooltipStore } from './tooltipLogic';
interface TooltipProps {
  /** The breakdown shown in the bubble. */
  content: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /**
   * `control`: wraps a button or other control to explain it (usually why it is disabled). The host keeps
   * hover working on disabled children, is focusable only while `focusable` is set, and is not underlined.
   */
  variant?: 'value' | 'control';
  /** Overrides whether the host itself is a tab stop (default: true for values, false for controls). */
  focusable?: boolean;
}

const INTERACTIVE = 'button, a, input, select, textarea, summary, [role=button]';

/**
 * Tooltip: rendered in a portal so no parent can clip it, kept inside the viewport, opened with hover intent,
 * pinned by click/tap, closed by Escape or a click elsewhere. Keyboard: shows on focus, hides on blur.
 */
export function Tooltip({ content, children, className, style, variant = 'value', focusable }: TooltipProps) {
  const id = useId();
  const open = useTooltipStore((s) => s.openId === id);
  const pinned = useTooltipStore((s) => s.openId === id && s.pinned);
  const hostRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const focusBubble = useRef(false);
  const pointerFocus = useRef(false);
  const [pos, setPos] = useState<{ left: number; top: number; maxHeight: number } | null>(null);

  const clear = () => window.clearTimeout(timer.current);
  const show = useCallback((pin = false) => {
    window.clearTimeout(timer.current);
    useTooltipStore.getState().show(id, pin);
  }, [id]);
  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    useTooltipStore.getState().hide(id);
  }, [id]);
  const showSoon = () => {
    clear();
    if (useTooltipStore.getState().openId === id) return;
    timer.current = window.setTimeout(() => show(), TOOLTIP_OPEN_MS);
  };
  const hideSoon = () => {
    clear();
    if (useTooltipStore.getState().pinned && useTooltipStore.getState().openId === id) return;
    timer.current = window.setTimeout(hide, TOOLTIP_CLOSE_MS);
  };
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    useTooltipStore.getState().hide(id);
  }, [id]);

  const place = useCallback(() => {
    const host = hostRef.current;
    const bubble = bubbleRef.current;
    if (!host || !bubble) return;
    bubble.style.maxHeight = '';
    const h = host.getBoundingClientRect();
    const b = bubble.getBoundingClientRect();
    setPos(placeBubble(h, { width: b.width, height: b.height }, { width: window.innerWidth, height: window.innerHeight }));
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place, content]);

  // Pinned from the keyboard: move focus into the bubble so long breakdowns can be scrolled with the arrow keys.
  useEffect(() => {
    if (pinned && focusBubble.current) bubbleRef.current?.focus({ preventScroll: true });
    focusBubble.current = false;
  }, [pinned]);

  useEffect(() => {
    if (!open) return;
    const onScroll = (e: Event) => {
      if (bubbleRef.current?.contains(e.target as Node)) return;
      // A keyboard-focused host keeps its bubble: focusing an off-screen value scrolls it into view, and closing on that
      // scroll made the tooltip vanish the moment it opened.
      if (pinned || hostRef.current?.contains(document.activeElement)) place();
      else hide();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (hostRef.current?.contains(t) || bubbleRef.current?.contains(t)) return;
      hide();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Focus inside the bubble would be lost when it unmounts: hand it back to the host's first focusable.
      if (bubbleRef.current?.contains(document.activeElement)) {
        const host = hostRef.current;
        const target = host?.matches('[tabindex]') ? host : host?.querySelector<HTMLElement>(INTERACTIVE);
        target?.focus();
      }
      hide();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, pinned, place, hide]);

  const tabbable = focusable ?? variant === 'value';
  // Portal into the themed app root so the bubble keeps the theme's CSS variables.
  const layer = typeof document === 'undefined' ? null : (document.querySelector('.app') ?? document.body);
  return (
    <span
      ref={hostRef}
      className={`tooltip-host${variant === 'control' ? ' tooltip-control' : ''}${pinned ? ' is-pinned' : ''} ${className ?? ''}`}
      style={style}
      tabIndex={tabbable ? 0 : undefined}
      data-derived=""
      aria-describedby={open ? id : undefined}
      onMouseEnter={showSoon}
      onMouseLeave={hideSoon}
      onPointerDown={() => {
        // Mouse focus on a wrapped control (a click) must not open its bubble; keyboard focus still does.
        if (variant === 'control') {
          pointerFocus.current = true;
          hide();
        }
      }}
      onFocus={() => {
        if (pointerFocus.current) {
          pointerFocus.current = false;
          return;
        }
        show();
      }}
      onBlur={(e) => {
        if (pinned || bubbleRef.current?.contains(e.relatedTarget)) return;
        hide();
      }}
      onClick={(e) => {
        pointerFocus.current = false;
        // Clicks on a wrapped control do their own thing; clicks on a value pin (or unpin) the tooltip.
        const target = e.target as HTMLElement;
        const inner = target.closest(INTERACTIVE);
        if (inner && inner !== hostRef.current && hostRef.current?.contains(inner)) {
          // Clicking a wrapped control does its job; a control's hint has nothing more to say, so close it.
          if (variant === 'control') hide();
          return;
        }
        if (pinned) hide();
        else show(true);
      }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === hostRef.current) {
          e.preventDefault();
          if (pinned) hide();
          else {
            focusBubble.current = true;
            show(true);
          }
        }
      }}
    >
      {children}
      {open &&
        layer &&
        createPortal(
          <span
            ref={bubbleRef}
            role="tooltip"
            id={id}
            tabIndex={pinned ? -1 : undefined}
            className={`tooltip-bubble${pinned ? ' is-pinned' : ''}${variant === 'control' ? ' is-control' : ''}`}
            style={open && pos ? { left: pos.left, top: pos.top, maxHeight: pos.maxHeight } : { left: 0, top: 0, visibility: 'hidden' }}
            onMouseEnter={clear}
            onMouseLeave={hideSoon}
            onBlur={(e) => {
              if (!hostRef.current?.contains(e.relatedTarget) && !bubbleRef.current?.contains(e.relatedTarget)) hide();
            }}
          >
            {content}
          </span>,
          layer,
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

/**
 * Explains a control, usually why it can't be used. With no reason it renders the control alone.
 * Disabled buttons don't receive hover, so the wrapper takes it and is a tab stop while disabled.
 */
export function Hint({ reason, disabled, children }: { reason: ReactNode; disabled?: boolean; children: ReactNode }) {
  if (reason === null || reason === undefined || reason === '' || reason === false) return <>{children}</>;
  return (
    <Tooltip content={reason} variant="control" focusable={disabled ?? false}>
      {children}
    </Tooltip>
  );
}
