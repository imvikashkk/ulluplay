import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactForm } from '@/components/info/ContactForm';
import { Card, PageShell } from '@/components/info/PageShell';
import { SUPPORT_EMAIL } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Contact Us | Ullu Play',
  description: `Get in touch with the Ullu Play team at ${SUPPORT_EMAIL}.`,
};

export default function ContactPage() {
  return (
    <PageShell
      eyebrow="Contact Us"
      title="We'd love to hear from you"
      intro="Questions, feedback or partnership ideas — drop us a message and our team will get back to you."
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <Card>
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-3)]">Email support</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 block break-all text-xl font-semibold text-white no-underline hover:text-[var(--brand-3)]">
              {SUPPORT_EMAIL}
            </a>
            <p className="m-0 mt-2 text-sm text-white/55">We usually reply within 24 hours.</p>
          </Card>
          <Card>
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-3)]">Quick answers</p>
            <p className="m-0 mt-3 text-sm text-white/55">Most questions about passes, payments, OTP and devices are answered in our Help Centre.</p>
            <Link href="/help" className="mt-4 inline-block text-sm font-semibold text-white underline underline-offset-4 hover:text-[var(--brand-3)]">
              Visit Help Centre →
            </Link>
          </Card>
          <Card>
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-3)]">Company</p>
            <p className="m-0 mt-3 text-white">Zenz World &amp; Kaama OTT</p>
            <p className="m-0 mt-1 text-sm">
              <a href="https://zenzworld.com" target="_blank" rel="noopener noreferrer" className="text-white/55 no-underline hover:text-white">zenzworld.com</a>
              <span className="text-white/30"> · </span>
              <a href="https://kaamaott.com" target="_blank" rel="noopener noreferrer" className="text-white/55 no-underline hover:text-white">kaamaott.com</a>
            </p>
          </Card>
        </div>
        <Card className="sm:p-8">
          <h2 className="m-0 text-xl font-bold text-white">Send us a message</h2>
          <p className="mb-6 mt-1 text-sm text-white/50">This opens your email app with your message ready to send.</p>
          <ContactForm />
        </Card>
      </div>
    </PageShell>
  );
}
