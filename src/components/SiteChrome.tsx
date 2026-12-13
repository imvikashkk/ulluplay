import Link from 'next/link';
import type { ReactNode } from 'react';
import { ACCENT_FILL, BRAND_STOPS, INK, LINE, LOGO_FILL, RED, RULE, SHADOW, YELLOW } from '@/lib/brand';

// Text-only wordmark: chunky yellow ULLU with a red drop shadow, then a red PLAY tag with a play triangle
export function Logo({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center select-none leading-none ${className}`} style={{ gap: size * 0.18 }}>
      <span
        className="k-display"
        style={{
          fontSize: size,
          letterSpacing: '0.03em',
          // Fill may be a gradient, so clip it to the text; drop-shadow (not text-shadow) keeps the offset shadow outside the glyphs
          background: LOGO_FILL,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          filter: `drop-shadow(${size * 0.06}px ${size * 0.06}px 0 ${SHADOW})`,
        }}
      >
        ULLU
      </span>
      <span
        className="k-display inline-flex items-center text-white"
        style={{
          fontSize: size * 0.5,
          letterSpacing: '0.14em',
          gap: size * 0.12,
          padding: `${size * 0.12}px ${size * 0.2}px ${size * 0.12}px ${size * 0.16}px`,
          borderRadius: size * 0.12,
          background: RED,
          transform: 'skewX(-8deg)',
        }}
      >
        <svg width={size * 0.36} height={size * 0.36} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
        </svg>
        PLAY
      </span>
    </span>
  );
}

// Solid top bar: logo left, page actions right
export function SiteHeader({ right, sticky = true }: { right?: ReactNode; sticky?: boolean }) {
  return (
    <header
      className={`${sticky ? 'sticky top-0' : 'relative'} z-40 flex items-center justify-between gap-3 px-4 md:px-10 h-14 md:h-16`}
      style={{ background: INK }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px" style={{ background: RULE }} />
      <Link href="/" className="no-underline" aria-label="Ullu Play home">
        <Logo />
      </Link>
      <div className="flex items-center gap-2">{right}</div>
    </header>
  );
}

// Small square-cornered action used in headers
export function HeaderAction({
  href,
  onClick,
  children,
  solid = false,
}: {
  href?: string;
  onClick?: () => void;
  children: ReactNode;
  solid?: boolean;
}) {
  const cls =
    'inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-[12px] font-semibold no-underline transition-colors cursor-pointer';
  const style = solid
    ? { background: ACCENT_FILL, color: INK, border: `1px solid ${YELLOW}` }
    : { background: 'transparent', color: 'rgba(245,239,230,.75)', border: `1px solid ${LINE}` };
  return href ? (
    <Link href={href} className={cls} style={style}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} style={style}>
      {children}
    </button>
  );
}

const SUPPORT_EMAIL = 'support@ulluplay.com';

// Same columns as the sister sites (chaskaplay, jalwaflix, mastibuzz, tadkagold)
const FOOTER_LINKS: { heading: string; links: { label: string; href: string }[] }[] = [
  {
    heading: 'Ullu Play',
    links: [
      { label: 'About Us', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Press', href: '/press' },
    ],
  },
  {
    heading: 'Help',
    links: [
      { label: 'Help Centre', href: '/help' },
      { label: 'Supported Devices', href: '/devices' },
      { label: 'Contact Us', href: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Terms of Use', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Cookie Preferences', href: '/cookies' },
    ],
  },
];

const COMPANIES = [
  { name: 'Zenz World', domain: 'zenzworld.com' },
  { name: 'Kaama OTT', domain: 'kaamaott.com' },
];

// Red → yellow text fill, the Ullu Play take on the sister sites' brand-text gradient
const brandText = {
  background: `linear-gradient(90deg, ${BRAND_STOPS[0]}, ${BRAND_STOPS[1]} 50%, ${BRAND_STOPS[2]})`,
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
} as const;

export function SiteFooter() {
  return (
    <footer
      className="k-body relative z-10 mt-auto"
      style={{ borderTop: `1px solid ${LINE}`, background: 'rgba(0,0,0,.4)' }}
    >
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-10">
        <div className="grid gap-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {FOOTER_LINKS.map((col) => (
            <div key={col.heading}>
              <p className="m-0 font-semibold text-white">{col.heading}</p>
              <ul className="m-0 mt-4 list-none p-0 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-white/50 no-underline transition-colors hover:text-[var(--k-accent)]">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="m-0 font-semibold text-white">Watch on</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {['Android', 'iPhone', 'Laptop', 'Smart TV', 'Web'].map((d) => (
                <span key={d} className="rounded-full px-3 py-1 text-xs text-white/60" style={{ border: '1px solid rgba(255,255,255,.15)' }}>
                  {d}
                </span>
              ))}
            </div>
            <p className="m-0 mt-6 font-semibold text-white">Support</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 inline-block text-white/50 no-underline transition-colors hover:text-[var(--k-accent)]">
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>

        {/* Brand signature */}
        <div className="mt-16 flex flex-col items-center pt-14 text-center" style={{ borderTop: `1px solid ${LINE}` }}>
          <Logo size={56} />
          <p className="m-0 mt-4 text-sm text-white/45">Masti Hai To Mast Hai</p>

          <div className="mt-8 flex items-center gap-4 text-[11px] font-medium uppercase tracking-[0.3em] text-white/35">
            <span className="h-px w-10" style={{ background: 'linear-gradient(to right, transparent, rgba(255,255,255,.3))' }} />
            A product of
            <span className="h-px w-10" style={{ background: 'linear-gradient(to left, transparent, rgba(255,255,255,.3))' }} />
          </div>
          <div className="mt-3 flex items-start justify-center gap-5 sm:gap-7">
            {COMPANIES.map((c, i) => (
              <div key={c.domain} className="flex items-start gap-5 sm:gap-7">
                {i > 0 && (
                  <span className="text-2xl font-semibold leading-none" style={brandText}>
                    &amp;
                  </span>
                )}
                <a href={`https://${c.domain}`} target="_blank" rel="noopener noreferrer" className="group flex flex-col items-center no-underline">
                  <span className="text-2xl font-semibold leading-none tracking-wide text-white transition-colors group-hover:text-[var(--k-accent)]">
                    {c.name}
                  </span>
                  <span className="mt-2 text-sm text-white/50 underline-offset-4 transition-colors group-hover:text-white/80 group-hover:underline">
                    {c.domain}
                  </span>
                </a>
              </div>
            ))}
          </div>

          <p className="m-0 mt-10 text-xs text-white/30">© 2026 Ullu Play. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

export const IconPlay = ({ s = 16 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
  </svg>
);

export const IconBack = ({ s = 16 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </svg>
);

export const IconUser = ({ s = 16 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5" />
  </svg>
);

export const IconHelp = ({ s = 16 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.5-5.2A8.5 8.5 0 1 1 21 12Z" />
    <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
  </svg>
);
