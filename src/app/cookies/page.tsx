import type { Metadata } from 'next';
import Link from 'next/link';
import { CookiePreferences } from '@/components/info/CookiePreferences';
import { PageShell } from '@/components/info/PageShell';
import { SUPPORT_EMAIL } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Cookie Preferences | Ullu Play',
  description: 'Choose which optional cookies Ullu Play may use.',
};

export default function CookiesPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Cookie Preferences"
      intro="Cookies help Ullu Play work smoothly and get better. Choose which optional cookies you're happy for us to use."
      updated="12 December 2026"
      width="prose"
    >
      <CookiePreferences />

      <div className="info-legal mt-12">
        <h2>What are cookies?</h2>
        <p>
          Cookies are small text files stored on your device when you visit a website. Some are essential — for
          example, the one that keeps you signed in after you enter your OTP. Others are optional and used only with
          your consent.
        </p>
        <h2>Changing your mind</h2>
        <p>
          You can come back to this page at any time to update your choices. You can also block or delete cookies in
          your browser settings, though some parts of the service (like staying signed in) may stop working.
        </p>
        <p>
          Read more in our <Link href="/privacy">Privacy Policy</Link>, or write to us at{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      </div>
    </PageShell>
  );
}
