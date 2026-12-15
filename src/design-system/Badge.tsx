import React from 'react';
import { Icon } from './Icon';

export type BadgeVariant = 'status' | 'success' | 'warning' | 'error' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  icon?: string;
  children: React.ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  status: 'bg-primary-container text-on-primary-container',
  success: 'bg-success-container text-on-surface border border-outline',
  warning: 'bg-warning-container text-on-surface',
  error: 'bg-error-container text-on-surface',
  neutral: 'bg-surface-variant border border-outline text-on-surface-variant',
};

const iconColorClasses: Record<BadgeVariant, string> = {
  status: 'text-primary-blue',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  neutral: 'text-on-surface-variant',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'status',
  icon,
  children,
  className = '',
}) => {
  return (
    <span
      role="status"
      className={`shrink-0 inline-flex items-center gap-xs px-md py-xs rounded-full ${variantClasses[variant]} ${className}`}
    >
      {icon && (
        <Icon name={icon} className={`text-[15px] ${iconColorClasses[variant]}`} />
      )}
      <span className="font-label text-label-sm">{children}</span>
    </span>
  );
};
