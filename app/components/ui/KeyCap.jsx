'use client';

export function KeyCap({
  label,
  icon: Icon,
  onClick,
  onHaptic,
  flex = 1,
  accent = false,
  danger = false
}) {
  return (
    <button
      onClick={(e) => {
        if (onHaptic) onHaptic(15);
        if (onClick) onClick(e);
      }}
      className="btn-glass"
      style={{
        flex: flex,
        height: '36px',
        padding: '0 8px',
        fontSize: '11px',
        fontWeight: 600,
        borderRadius: '8px',
        borderColor: accent ? 'var(--accent-cyan)' : (danger ? 'var(--accent-red)' : 'var(--border-glass)'),
        color: accent ? 'var(--accent-cyan)' : (danger ? 'var(--accent-red)' : 'var(--text-primary)'),
        background: accent ? 'rgba(0, 229, 255, 0.12)' : 'var(--bg-surface)'
      }}
    >
      {Icon && <Icon size={14} />}
      {label && <span>{label}</span>}
    </button>
  );
}
