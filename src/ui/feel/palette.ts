/** Colours the art is drawn in: CSS variables by default, resolved colours for the share card canvas. */
export interface ArtPalette {
  text: string;
  muted: string;
  panel: string;
  accent: string;
  warn: string;
}
export const CSS_PALETTE: ArtPalette = { text: 'var(--text)', muted: 'var(--muted)', panel: 'var(--panel-2)', accent: 'var(--accent)', warn: 'var(--warn)' };
