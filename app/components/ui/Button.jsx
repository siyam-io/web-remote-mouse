'use client';

export function Button({
  children,
  onClick,
  variant = 'default', // 'default' | 'primary' | 'danger' | 'ghost' | 'circular' | 'accent'
  size = 'md',        // 'sm' | 'md' | 'lg' | 'icon'
  disabled = false,
  active = false,
  fullWidth = false,
  className = '',
  style = {},
  title,
  onHaptic,
  hapticPattern = 15,
  ...props
}) {
  const handleClick = (e) => {
    if (disabled) return;
    if (onHaptic) onHaptic(hapticPattern);
    if (onClick) onClick(e);
  };

  // Base styles
  const baseStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    transition: 'all 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
    outline: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    width: fullWidth ? '100%' : 'auto',
    ...style
  };

  // Size configurations
  const sizeStyles = {
    sm: { height: '32px', padding: '0 10px', fontSize: '11px', borderRadius: '8px' },
    md: { height: '40px', padding: '0 14px', fontSize: '13px', borderRadius: '10px' },
    lg: { height: '50px', padding: '0 20px', fontSize: '14px', borderRadius: '12px' },
    icon: { width: '38px', height: '38px', padding: '0', borderRadius: '10px' },
    circular: { width: '48px', height: '48px', padding: '0', borderRadius: '50%' }
  };

  // Variant configurations
  const variantStyles = {
    default: {
      background: active ? 'rgba(0, 229, 255, 0.18)' : 'var(--bg-surface)',
      border: active ? '1px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
      color: active ? 'var(--accent-cyan)' : 'var(--text-primary)'
    },
    primary: {
      background: 'var(--accent-cyan)',
      border: '1px solid var(--accent-cyan)',
      color: '#000',
      boxShadow: 'var(--shadow-glow)'
    },
    accent: {
      background: 'rgba(0, 229, 255, 0.15)',
      border: '1px solid var(--accent-cyan)',
      color: 'var(--accent-cyan)'
    },
    danger: {
      background: active ? 'rgba(255, 61, 113, 0.28)' : 'rgba(255, 61, 113, 0.12)',
      border: '1px solid var(--accent-red)',
      color: 'var(--accent-red)',
      boxShadow: active ? '0 0 16px rgba(255, 61, 113, 0.4)' : 'none'
    },
    ghost: {
      background: 'transparent',
      border: '1px solid transparent',
      color: 'var(--text-secondary)'
    }
  };

  const finalStyle = {
    ...baseStyle,
    ...(sizeStyles[variant === 'circular' ? 'circular' : size] || sizeStyles.md),
    ...(variantStyles[variant] || variantStyles.default)
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      title={title}
      style={finalStyle}
      className={`btn-atomic ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
