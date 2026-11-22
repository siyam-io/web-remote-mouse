'use client';

export function GlassCard({
  children,
  padding = '14px',
  borderRadius = '16px',
  elevated = false,
  style = {},
  className = '',
  ...props
}) {
  return (
    <div
      style={{
        background: elevated ? 'var(--bg-glass-elevated)' : 'var(--bg-glass)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid var(--border-glass)',
        borderRadius: borderRadius,
        padding: padding,
        ...style
      }}
      className={`glass-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
