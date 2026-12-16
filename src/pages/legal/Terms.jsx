import LegalLayout from '@/components/legal/LegalLayout';
import PublicShell from '@/components/public/PublicShell';

export default function Terms() {
  return (
    <PublicShell>
      <LegalLayout
        title="Terms of Service"
        updated="Dec 2, 2026"
        intro="These Terms of Service govern your use of Yueora. Please read them carefully — they explain how the service works, your rights and responsibilities, and what we expect from each other."
        sections={[
          {
            id: 'introduction',
            heading: 'Introduction',
            paragraphs: [
              'Yueora provides tools to import, recognize, organize, practice, record, and share your personal sheet music library. By accessing or using Yueora, you agree to be bound by these Terms of Service.',
            ],
          },
          {
            id: 'your-account',
            heading: 'Your Account',
            paragraphs: [
              'You need an account to access your personal workspace and saved library features in Yueora. You are responsible for safeguarding your sign-in credentials and for all activity that takes place while signed in to your account.',
            ],
          },
          {
            id: 'your-content',
            heading: 'Your Content & Ownership',
            paragraphs: [
              'You retain full ownership of the scores, files, practice records, and preserved recordings you upload or create in Yueora.',
              'You grant Yueora a limited, non-exclusive license solely to process, recognize, store, display, play back, and share your content as directed by your account and sharing settings in order to operate and provide the service. Purchasing or possessing a copy of third-party sheet music does not confer ownership of its underlying copyright or grant permission to publicly distribute it.',
            ],
          },
          {
            id: 'acceptable-use',
            heading: 'Acceptable Use',
            paragraphs: [
              'You agree to use Yueora lawfully and responsibly, and to respect the copyright and rights of composers, arrangers, publishers, and other rightsholders.',
            ],
            list: [
              'Only upload scores and materials you own, created yourself, or have explicit authorization to use',
              'Respect the copyright and intellectual property rights of composers, arrangers, and rightsholders',
              'Protect your account security and sign-in credentials',
              'Use the service only within lawful, reasonable personal and authorized study limits',
              'Share scores and preserved takes strictly with recipients authorized to access them',
            ],
          },
          {
            id: 'prohibited-activities',
            heading: 'Prohibited Activities',
            paragraphs: [
              'You agree not to misuse Yueora, upload unauthorized copyrighted materials, or interfere with other musicians or platform operations.',
            ],
            list: [
              'Upload, transmit, or distribute copyrighted sheet music or recordings without authorization',
              'Use Yueora to harass, threaten, or harm others, or distribute harmful or unlawful content',
              'Attempt to disrupt, probe, reverse-engineer, overload, or bypass platform security controls',
              'Share private or restricted scores with people who are not authorized to access them',
              'Run automated scrapers, bots, or abusive traffic against the service',
            ],
          },
          {
            id: 'enforcement',
            heading: 'Enforcement & Termination',
            paragraphs: [
              'You may stop using Yueora and delete your account at any time.',
              'If content or account activity violates these terms, we may remove violating content, revoke active sharing links, or suspend the offending account. Serious or repeated violations may result in permanent account closure.',
            ],
          },
          {
            id: 'reporting-violations',
            heading: 'Reporting Violations',
            paragraphs: [
              'If you encounter unauthorized, infringing, or abusive content on a shared score, use “Report this score” directly on the shared score page, review our Copyright & Takedown page for infringement notices, or reach out through Support.',
            ],
          },
          {
            id: 'plans-and-billing',
            heading: 'Plans & Billing',
            paragraphs: [
              'Some features and workspace allowances require a paid plan. You can review or change your plan at any time. Fees are billed in advance and are non-refundable except where required by law.',
            ],
          },
          {
            id: 'disclaimers',
            heading: 'Disclaimers',
            paragraphs: [
              'Yueora is provided “as is.” Optical recognition and practice tools are helpful aids but are not guaranteed to be error-free. You remain responsible for reviewing and verifying your own scores.',
            ],
          },
          {
            id: 'contact',
            heading: 'Contact',
            paragraphs: [
              'Questions about these terms? Visit our Help Center or reach out via Contact Support.',
            ],
          },
        ]}
      />
    </PublicShell>
  );
}
