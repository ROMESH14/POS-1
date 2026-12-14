const SUPPORT_EMAIL = 'techzoner19@gmail.com';

export default function AppFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="app-footer no-print">
      <div className="app-footer-brand">
        <span className="app-footer-logo" aria-hidden>
          R
        </span>
        <span className="app-footer-copy">
          © {year} <strong>Rtechzone</strong>
          <span className="app-footer-dot" aria-hidden>
            •
          </span>
          All rights reserved.
        </span>
      </div>

      <a className="app-footer-contact" href={`mailto:${SUPPORT_EMAIL}`}>
        <svg
          className="app-footer-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
          <path d="m3.5 7 7.4 5.3a2 2 0 0 0 2.2 0L20.5 7" />
        </svg>
        <span className="app-footer-contact-label">Contact</span>
        <span className="app-footer-contact-email">{SUPPORT_EMAIL}</span>
      </a>
    </footer>
  );
}
