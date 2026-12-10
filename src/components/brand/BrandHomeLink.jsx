import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { cn } from '@/lib/utils';
import Logo from './Logo';

/**
 * BrandHomeLink — unified clickable Yueora brand navigation.
 * Resolves `/` when unauthenticated and `/practice` when authenticated,
 * using AuthContext readiness to prevent premature navigation during init.
 *
 * @type {import('react').ForwardRefExoticComponent<
 *   {
 *     variant?: 'full' | 'compact' | 'mark',
 *     size?: 'sm' | 'md' | 'sidebar' | 'lg',
 *     tone?: 'default' | 'inverse' | 'muted',
 *     label?: string,
 *     className?: string,
 *     children?: import('react').ReactNode,
 *     onClick?: import('react').MouseEventHandler<HTMLAnchorElement>,
 *     'aria-label'?: string,
 *     'data-qa'?: string,
 *   } & import('react').RefAttributes<HTMLAnchorElement>
 * >}
 */
const BrandHomeLink = forwardRef(function BrandHomeLink(
  {
    variant = 'full',
    size = 'md',
    tone = 'default',
    label = undefined,
    className = '',
    children = null,
    onClick = undefined,
    'aria-label': ariaLabel = 'Yueora home',
    'data-qa': dataQa = undefined,
    ...props
  },
  ref
) {
  const { isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const isAuthReady = Boolean(authChecked && !isLoadingAuth);
  const destination = isAuthenticated ? '/practice' : '/';

  const handleClick = (e) => {
    if (!isAuthReady) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  return (
    <Link
      {...props}
      ref={ref}
      to={destination}
      onClick={handleClick}
      aria-label={ariaLabel}
      aria-busy={!isAuthReady ? 'true' : undefined}
      data-qa={dataQa}
      data-brand-destination={destination}
      data-auth-ready={isAuthReady ? 'true' : 'false'}
      className={cn(
        'inline-flex items-center rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        className
      )}
    >
      {children || (
        <Logo
          variant={variant}
          size={size}
          tone={tone}
          label={label}
        />
      )}
    </Link>
  );
});

BrandHomeLink.displayName = 'BrandHomeLink';

export default BrandHomeLink;
