import LegalLayout from '@/components/legal/LegalLayout';
import PublicShell from '@/components/public/PublicShell';

export default function Privacy() {
  return (
    <PublicShell>
      <LegalLayout
        title="Privacy Policy"
        updated="Dec 2, 2026"
        intro="Yueora is built around your personal music library, so we take privacy seriously. This explains what we collect, how it is used, and the choices you have."
        sections={[
          {
            heading: 'What we collect',
            paragraphs: [
              'Account information such as your email address and display name.',
              'The scores, audio/video takes, and practice data you upload or generate while using Yueora.',
            ],
            list: [
              'Email address and account profile details',
              'Uploaded scores and optical recognition results',
              'Practice session history, notes, and progress metrics',
              'Preserved takes (audio or video recordings you choose to save)',
              'Limited usage analytics (when enabled)',
            ],
          },
          {
            heading: 'How we use it',
            paragraphs: [
              'To provide the service — score recognition, managing your library, practice tools, preserved takes, and sharing you initiate.',
              'To maintain reliability and improve recognition quality. We never sell your personal data.',
            ],
          },
          {
            heading: 'Sharing',
            paragraphs: [
              'Your scores, practice history, and preserved takes remain private unless you explicitly choose to share them with specific collaborators or through a share link. We do not share your content with third parties for advertising.',
            ],
          },
          {
            heading: 'Your choices',
            paragraphs: [
              'You can export your workspace data or initiate account deletion from Settings → Data & Privacy. You can also manage optional analytics and sharing preferences there.',
            ],
          },
          {
            heading: 'Security',
            paragraphs: [
              'We apply reasonable safeguards to help protect your data, though no system can guarantee complete security. We recommend keeping strong authentication enabled on your primary sign-in account.',
            ],
          },
          {
            heading: 'Contact',
            paragraphs: [
              'Have questions about privacy or your data? Visit the Help Center or reach out via Contact Support.',
            ],
          },
        ]}
      />
    </PublicShell>
  );
}
