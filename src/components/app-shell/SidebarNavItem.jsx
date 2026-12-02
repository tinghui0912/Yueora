import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function SidebarNavItem({
  to,
  icon: Icon,
  label,
  badge = null,
  end = false,
  isActive: isActiveOverride = undefined,
  className = '',
  onClick = undefined,
  ...props
}) {
  const renderInner = (active) => (
    <>
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <Icon
            className={cn(
              'h-5 w-5 shrink-0 transition-colors',
              active ? 'text-brand' : 'text-ink-tertiary group-hover:text-ink-primary'
            )}
            aria-hidden="true"
          />
        )}
        <span className="truncate">{label}</span>
      </div>
      {badge && <div>{badge}</div>}
    </>
  );

  // When explicit workspace active state is supplied, render Link so React Router NavLink
  // does not strip aria-current="page" on nested cross-prefix routes like /score/:id/setup.
  if (typeof isActiveOverride === 'boolean') {
    return (
      <Link
        to={to}
        onClick={onClick}
        aria-current={isActiveOverride ? 'page' : undefined}
        className={cn(
          'group relative flex items-center justify-between rounded-nav px-4 py-3 type-body-small font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
          isActiveOverride
            ? 'bg-nav-active font-medium text-brand'
            : 'text-ink-tertiary hover:text-ink-primary',
          className
        )}
        {...props}
      >
        {renderInner(isActiveOverride)}
      </Link>
    );
  }

  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center justify-between rounded-nav px-4 py-3 type-body-small font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
          isActive
            ? 'bg-nav-active font-medium text-brand'
            : 'text-ink-tertiary hover:text-ink-primary',
          className
        )
      }
      {...props}
    >
      {({ isActive }) => renderInner(isActive)}
    </NavLink>
  );
}

export default SidebarNavItem;
