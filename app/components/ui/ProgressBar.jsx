'use client';

export function ProgressBar({
  value = 0, // 0 to 100
  height = '8px',
  variant = 'cyan', // 'cyan' | 'vu' | 'green'
  borderRadius = '4px'
}) {
  const clampedValue = Math.min(100, Math.max(0, value));

  const gradients = {
    vu: 'linear-gradient(90deg, #00e5ff 0%, #00e676 65%, #ffaa00 85%, #ff3d71 100%)',
    cyan: 'linear-gradient(90deg, rgba(0,229,255,0.4) 0%, #00e5ff 100%)',
    green: 'linear-gradient(90deg, rgba(0,230,118,0.4) 0%, #00e676 100%)'
  };

  return (
    <div style={{
      width: '100%',
      height: height,
      backgroundColor: 'rgba(0, 0, 0, 0.45)',
      borderRadius: borderRadius,
      overflow: 'hidden',
      border: '1px solid var(--border-glass)',
      position: 'relative'
    }}>
      <div style={{
        height: '100%',
        width: `${clampedValue}%`,
        background: gradients[variant] || gradients.cyan,
        borderRadius: borderRadius,
        transition: 'width 0.08s ease-out'
      }} />
    </div>
  );
}
