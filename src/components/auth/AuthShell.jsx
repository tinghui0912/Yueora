import BrandHomeLink from '@/components/brand/BrandHomeLink';

/**
 * AuthShell — single quiet, editorial, low-distraction shell for all authentication routes:
 * Login, Register, Forgot Password, Reset Password, Verify Email, and TOTP challenge (/mfa).
 * Owns the <main> landmark for standalone authentication screens.
 *
 * @param {{
 *   title: import('react').ReactNode,
 *   subtitle?: import('react').ReactNode,
 *   footer?: import('react').ReactNode,
 *   embedded?: boolean,
 *   dataQa?: string,
 *   children?: import('react').ReactNode,
 * }} props
 */
export default function AuthShell({
  title,
  subtitle = null,
  footer = null,
  embedded = false,
  dataQa = 'auth-shell',
  children = null,
}) {
  const Container = embedded ? 'div' : 'main';

  return (
    <Container
      data-qa={dataQa}
      className={
        embedded
          ? 'flex flex-col items-center justify-center bg-surface-canvas px-4 py-6'
          : 'flex min-h-dvh flex-col items-center justify-center bg-surface-canvas px-4 py-12'
      }
    >
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <BrandHomeLink
            variant="mark"
            size="lg"
            data-qa="auth-brand-link"
          />
        </div>

        <div className="mb-6 text-center">
          <h1 className="type-page-title text-ink-primary">{title}</h1>
          {subtitle && (
            <p className="mt-2 type-body-small text-ink-secondary">{subtitle}</p>
          )}
        </div>

        <div className="border-t border-line-subtle pt-6">
          {children}
        </div>

        {footer && (
          <p className="mt-6 text-center type-body-small text-ink-tertiary">{footer}</p>
        )}
      </div>
    </Container>
  );
}
