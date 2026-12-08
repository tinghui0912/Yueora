import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';

export function SidebarNavItem({
  to,
  icon: Icon,
  label,
  badge = null,
  end = false,
  collapsed = false,
  isActive: isActiveOverride = undefined,
  className = '',
  onClick = undefined,
  ...props
}) {
  const renderInner = (active) => (
    <>
      <div className={cn('flex items-center min-w-0', collapsed ? 'justify-center' : 'gap-3')}>
        {Icon && (
          <Icon
            className={cn(
              'h-5 w-5 shrink-0 transition-colors',
              active ? 'text-brand' : 'text-ink-tertiary group-hover:text-ink-primary'
            )}
            aria-hidden="true"
          />
        )}
        <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
      </div>
      {!collapsed && badge && <div>{badge}</div>}
    </>
  );

  // When explicit workspace active state is supplied, render Link so React Router NavLink
  // does not strip aria-current="page" on nested cross-prefix routes like /score/:id/setup.
  const linkNode =
    typeof isActiveOverride === 'boolean' ? (
      <Link
        to={to}
        onClick={onClick}
        aria-label={collapsed ? label : undefined}
        aria-current={isActiveOverride ? 'page' : undefined}
        className={cn(
          'group relative flex items-center rounded-nav type-body-small font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
          collapsed ? 'mx-auto h-11 w-11 justify-center p-0' : 'justify-between px-4 py-3',
          isActiveOverride ? 'bg-nav-active font-medium text-brand' : 'text-ink-tertiary hover:text-ink-primary',
          className
        )}
        {...props}
      >
        {renderInner(isActiveOverride)}
      </Link>
    ) : (
      <NavLink
        to={to}
        end={end}
        onClick={onClick}
        aria-label={collapsed ? label : undefined}
        className={({ isActive }) =>
          cn(
            'group relative flex items-center rounded-nav type-body-small font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            collapsed ? 'mx-auto h-11 w-11 justify-center p-0' : 'justify-between px-4 py-3',
            isActive ? 'bg-nav-active font-medium text-brand' : 'text-ink-tertiary hover:text-ink-primary',
            className
          )
        }
        {...props}
      >
        {({ isActive }) => renderInner(isActive)}
      </NavLink>
    );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }

  return linkNode;
}

export default SidebarNavItem;
