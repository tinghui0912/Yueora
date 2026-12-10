import { Link } from 'react-router-dom';
import LegalLayout from '@/components/legal/LegalLayout';
import PublicShell from '@/components/public/PublicShell';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/patterns/Notice';
import { Separator } from '@/components/ui/separator';

export default function Copyright() {
  return (
    <PublicShell>
      <LegalLayout
        title="Copyright & Takedown"
        updated="Dec 2, 2026"
        intro="Yueora lets you upload, recognize, and share sheet music. Copyright matters here. This page explains your responsibilities, how infringement is reported, and how counter-notices are handled."
        sections={[
          {
            heading: 'Your responsibility',
            paragraphs: [
              'You are responsible for making sure you have the rights or authorization needed to upload and share any score you add to Yueora. If you are unsure whether a work is protected by copyright, verify before uploading or sharing it.',
              'Sharing a link does not transfer copyright or ownership. Only share scores with people who are authorized to receive them.',
            ],
          },
          {
            heading: 'Reporting infringement',
            paragraphs: [
              'If you believe a score or shared take on Yueora infringes your copyright, please notify us so we can review it and restrict or remove access where appropriate.',
              'You can use the “Report this score” option on any shared score link, or follow the support channels listed below.',
            ],
          },
          {
            heading: 'What to include',
            paragraphs: [
              'Please provide accurate details so a claim can be evaluated cleanly:',
            ],
            list: [
              'A clear identification of the copyrighted work claimed to be infringed',
              'The location of the allegedly infringing content (such as the shared link or score title)',
              'Your name and reliable contact details',
              'A good-faith statement that the disputed use is not authorized by the copyright owner, its agent, or the law',
            ],
          },
          {
            heading: 'Counter-notice',
            paragraphs: [
              'If content you uploaded was removed due to an infringement claim and you believe it was removed by mistake or misidentification, you may contact Support to request a review.',
            ],
          },
          {
            heading: 'Repeat infringers',
            paragraphs: [
              'In accordance with our Terms of Service, Yueora may restrict sharing or terminate accounts belonging to users who repeatedly upload or share infringing material.',
            ],
          },
        ]}
      >
        <Separator />
        <Notice tone="neutral" padding="md" className="mt-6" data-qa="copyright-takedown-notice">
          <p className="type-subsection text-ink-primary">Takedown &amp; counter-notice requests</p>
          <p className="mt-1.5 type-body-small text-ink-secondary">
            Direct online takedown intake and designated copyright-agent contact details are not yet published in this preview environment.
            If you need to report content or inquire about a removal, please reach out through our existing Support page or browse Help Center guidance.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button intent="secondary" size="md" asChild>
              <Link
                to="/contact?category=other&subject=Copyright%20%26%20Takedown"
                data-qa="copyright-contact-support"
              >
                Contact Us
              </Link>
            </Button>
            <Button intent="quiet" size="md" asChild>
              <Link to="/help" data-qa="copyright-help-link">
                Visit Help Center
              </Link>
            </Button>
          </div>
        </Notice>
      </LegalLayout>
    </PublicShell>
  );
}
