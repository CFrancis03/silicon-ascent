import { memo, useEffect, useRef } from 'react';
import type { CameraBus } from './camera';
import type { NodeView } from './model';
import type { TreeLayout } from './treeLayout';

export const MINI_W = 200;
export const MINI_H = 130;

const DISC_VAR = { hardware: '--tt-hardware', software: '--tt-software', networking: '--tt-networking', data: '--tt-data', design: '--tt-design' } as const;

interface Props {
  layout: TreeLayout;
  views: ReadonlyMap<string, NodeView>;
  bus: CameraBus;
  size: () => { w: number; h: number };
  /** Called when a drag on the minimap ends, so the caller can persist the camera. */
  onSettle: () => void;
}

const inJsdom = (): boolean => typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

/** 200x130 overview. Static dots are drawn once per layout into a bitmap; statuses on view change; the viewport rectangle per camera frame. */
export const Minimap = memo(function Minimap({ layout, views, bus, size, onSettle }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bitmap = useRef<HTMLCanvasElement | null>(null);
  const status = useRef<HTMLCanvasElement | null>(null);
  const raf = useRef(0);
  const scale = Math.min(MINI_W / layout.width, MINI_H / layout.height);
  const ox = (MINI_W - layout.width * scale) / 2;
  const oy = (MINI_H - layout.height * scale) / 2;

  const paintRect = (): void => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx || !bitmap.current || !status.current) return;
    const dpr = cv.width / MINI_W;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MINI_W, MINI_H);
    ctx.drawImage(bitmap.current, 0, 0, MINI_W, MINI_H);
    ctx.drawImage(status.current, 0, 0, MINI_W, MINI_H);
    const c = bus.get();
    const { w, h } = size();
    const css = getComputedStyle(cv);
    ctx.strokeStyle = css.getPropertyValue('--text').trim() || '#fff';
    ctx.lineWidth = 1.2;
    const rx = ox + (-c.x / c.k) * scale;
    const ry = oy + (-c.y / c.k) * scale;
    ctx.strokeRect(rx, ry, (w / c.k) * scale, (h / c.k) * scale);
  };
  const schedule = (): void => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      paintRect();
    });
  };

  // Static dots, once per layout.
  useEffect(() => {
    const cv = ref.current;
    if (!cv || inJsdom()) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = MINI_W * dpr;
    cv.height = MINI_H * dpr;
    const mk = (): HTMLCanvasElement => {
      const o = document.createElement('canvas');
      o.width = MINI_W * dpr;
      o.height = MINI_H * dpr;
      return o;
    };
    bitmap.current = mk();
    status.current = mk();
    const ctx = bitmap.current.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const css = getComputedStyle(cv);
    ctx.fillStyle = css.getPropertyValue('--muted').trim() || '#888';
    ctx.globalAlpha = 0.45;
    for (const p of layout.placed.values()) ctx.fillRect(ox + (p.x - 4) * scale - 0.5, oy + (p.cy - 4) * scale - 0.5, Math.max(1.5, 8 * scale), Math.max(1.5, 8 * scale));
    schedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  // Status colours, when the views change.
  useEffect(() => {
    const cv = ref.current;
    const ctx = status.current?.getContext('2d');
    if (!cv || !ctx || !status.current || inJsdom()) return;
    const dpr = status.current.width / MINI_W;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MINI_W, MINI_H);
    const css = getComputedStyle(cv);
    for (const p of layout.placed.values()) {
      const st = views.get(p.id)?.status;
      if (st !== 'owned' && st !== 'researching' && st !== 'available') continue;
      ctx.fillStyle = css.getPropertyValue(DISC_VAR[p.node.discipline]).trim() || '#fff';
      ctx.globalAlpha = st === 'owned' ? 1 : st === 'researching' ? 0.8 : 0.5;
      const s = Math.max(2.2, 11 * scale);
      ctx.fillRect(ox + p.x * scale - s / 2, oy + p.cy * scale - s / 2, s, s);
    }
    schedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, views]);

  useEffect(() => {
    const off = bus.subscribe(schedule);
    window.addEventListener('resize', schedule);
    return () => {
      off();
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus]);

  const panTo = (e: React.PointerEvent): void => {
    const cv = ref.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const lx = (e.clientX - r.left - ox) / scale;
    const ly = (e.clientY - r.top - oy) / scale;
    const c = bus.get();
    const { w, h } = size();
    bus.set({ k: c.k, x: w / 2 - lx * c.k, y: h / 2 - ly * c.k });
  };
  return (
    <canvas
      ref={ref}
      className="tt-minimap"
      width={MINI_W}
      height={MINI_H}
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        panTo(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) panTo(e);
      }}
      onPointerUp={onSettle}
    />
  );
});
