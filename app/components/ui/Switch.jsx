'use client';

export function Switch({
  checked = false,
  onChange,
  disabled = false,
  label,
  description,
  onHaptic
}) {
  const handleToggle = () => {
    if (disabled) return;
    if (onHaptic) onHaptic(12);
    if (onChange) onChange(!checked);
  };

  return (
    <div
      onClick={handleToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        width: '100%',
        padding: '6px 0',
        userSelect: 'none',
        WebkitUserSelect: 'none'
      }}
    >
      {(label || description) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {label && (
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {label}
            </span>
          )}
          {description && (
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {description}
            </span>
          )}
        </div>
      )}

      {/* Pill Track */}
      <div style={{
        width: '44px',
        height: '24px',
        borderRadius: '12px',
        backgroundColor: checked ? 'var(--accent-cyan)' : 'rgba(255, 255, 255, 0.15)',
        border: checked ? '1px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
        position: 'relative',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        boxShadow: checked ? 'var(--shadow-glow)' : 'none',
        flexShrink: 0
      }}>
        {/* Sliding Thumb */}
        <div style={{
          width: '18px',
          height: '18px',
          borderRadius: '50%',
          backgroundColor: checked ? '#000' : '#fff',
          position: 'absolute',
          top: '2px',
          left: checked ? '22px' : '2px',
          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)'
        }} />
      </div>
    </div>
  );
}
