import { supportUrl } from '../config';

/** "Support the game" link. Renders nothing at all while no support URL is configured. */
export function SupportLink({ className }: { className?: string }) {
  const url = supportUrl();
  if (url === '') return null;
  return (
    <a className={`support-link${className ? ` ${className}` : ''}`} href={url} target="_blank" rel="noopener noreferrer" data-testid="support-link">
      <span aria-hidden="true">☕</span> Support the game
    </a>
  );
}
