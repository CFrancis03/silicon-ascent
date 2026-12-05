import { contactUrl } from '../config';

/** Plain-language privacy note (accurate to docs/specs/leaderboard.md section 7 and server/README.md). */
export function PrivacyNote() {
  const contact = contactUrl();
  return (
    <div className="privacy-note" data-testid="privacy-note">
      <h3 className="panel-title">Privacy</h3>
      <ul>
        <li>Your saves and settings stay in your browser (localStorage). There is no account.</li>
        <li>Nothing is sent anywhere unless you choose to submit a ranked run to the leaderboard.</li>
        <li>
          If you do, the leaderboard stores your chosen display name, an anonymous id derived from a random secret kept in your browser,
          and your run&apos;s score details. To check the run, the game sends the run&apos;s action log (which includes your founder name); it is held only until the run is checked, and afterwards the server keeps only a hash of it.
          No email address, IP address or browser details are stored with your runs.
        </li>
        <li>
          To limit abuse, the server uses a short-lived, salted key derived from your connection for rate limiting. It is not stored once your
          run has been processed. Until then it is pseudonymous rather than anonymous: someone holding the server&apos;s secret could in
          principle work back to an address from it.
        </li>
        <li>
          To ask for your runs to be hidden or deleted, send your anonymous id (shown on the leaderboard screen) to the game&apos;s operator.{' '}
          {contact !== '' ? (
            <>
              Contact: <a href={contact} target="_blank" rel="noopener noreferrer">ask for deletion</a>.
            </>
          ) : (
            <>For how to reach them, see the game&apos;s page.</>
          )}
        </li>
      </ul>
    </div>
  );
}
