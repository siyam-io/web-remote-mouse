'use client';

export function Text({
  children,
  variant = 'body', // 'h1' | 'h2' | 'title' | 'body' | 'caption' | 'mono'
  color = 'primary', // 'primary' | 'secondary' | 'muted' | 'cyan' | 'green' | 'red' | 'amber'
  weight = 'normal', // 'normal' | 'medium' | 'semibold' | 'bold'
  align = 'left',
  style = {},
  className = ''
}) {
  const colorMap = {
    primary: 'var(--text-primary)',
    secondary: 'var(--text-secondary)',
    muted: 'var(--text-muted)',
    cyan: 'var(--accent-cyan)',
    green: 'var(--accent-green)',
    red: 'var(--accent-red)',
    amber: 'var(--accent-amber)'
  };

  const weightMap = {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700
  };

  const variantStyles = {
    h1: { fontSize: '20px', fontWeight: 700, letterSpacing: '-0.5px' },
    h2: { fontSize: '16px', fontWeight: 700, letterSpacing: '-0.3px' },
    title: { fontSize: '14px', fontWeight: 600 },
    body: { fontSize: '13px', lineHeight: '1.4' },
    caption: { fontSize: '11px', letterSpacing: '0.2px' },
    mono: { fontSize: '11px', fontFamily: 'monospace' }
  };

  return (
    <span
      style={{
        color: colorMap[color] || colorMap.primary,
        fontWeight: weightMap[weight] || variantStyles[variant]?.fontWeight || 400,
        textAlign: align,
        ...variantStyles[variant],
        ...style
      }}
      className={`atomic-text ${className}`}
    >
      {children}
    </span>
  );
}
