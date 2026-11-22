'use client';

export function Badge({
  children,
  variant = 'neutral', // 'success' | 'warning' | 'danger' | 'info' | 'neutral'
  dot = false,
  pulse = false,
  size = 'md', // 'sm' | 'md'
  style = {}
}) {
  const variantColors = {
    success: {
      color: 'var(--accent-green)',
      bg: 'rgba(0, 230, 118, 0.15)',
      border: 'rgba(0, 230, 118, 0.35)',
      dotColor: 'var(--accent-green)'
    },
    warning: {
      color: 'var(--accent-amber)',
      bg: 'rgba(255, 170, 0, 0.15)',
      border: 'rgba(255, 170, 0, 0.35)',
      dotColor: 'var(--accent-amber)'
    },
    danger: {
      color: 'var(--accent-red)',
      bg: 'rgba(255, 61, 113, 0.18)',
      border: 'rgba(255, 61, 113, 0.35)',
      dotColor: 'var(--accent-red)'
    },
    info: {
      color: 'var(--accent-cyan)',
      bg: 'rgba(0, 229, 255, 0.15)',
      border: 'rgba(0, 229, 255, 0.35)',
      dotColor: 'var(--accent-cyan)'
    },
    neutral: {
      color: 'var(--text-secondary)',
      bg: 'rgba(255, 255, 255, 0.08)',
      border: 'var(--border-glass)',
      dotColor: 'var(--text-muted)'
    }
  };

  const currentVariant = variantColors[variant] || variantColors.neutral;

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      padding: size === 'sm' ? '2px 6px' : '4px 10px',
      fontSize: size === 'sm' ? '10px' : '11px',
      fontWeight: 600,
      borderRadius: '20px',
      backgroundColor: currentVariant.bg,
      border: `1px solid ${currentVariant.border}`,
      color: currentVariant.color,
      letterSpacing: '0.3px',
      whiteSpace: 'nowrap',
      ...style
    }}>
      {dot && (
        <span style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: currentVariant.dotColor,
          boxShadow: pulse ? `0 0 8px ${currentVariant.dotColor}` : 'none',
          animation: pulse ? 'atomicPulse 1.4s infinite alternate' : 'none'
        }} />
      )}
      {children}
      <style jsx>{`
        @keyframes atomicPulse {
          0% { opacity: 0.4; transform: scale(0.85); }
          100% { opacity: 1; transform: scale(1.15); }
        }
      `}</style>
    </span>
  );
}
