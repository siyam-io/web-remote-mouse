'use client';

export function TabGroup({
  tabs = [], // [{ id: 'trackpad', label: 'Trackpad', shortLabel?: 'Pad', icon: Icon }]
  activeTab,
  onChange,
  onHaptic,
  size = 'md',
  style = {}
}) {
  return (
    <div style={{
      display: 'inline-flex',
      background: 'rgba(0, 0, 0, 0.45)',
      padding: '2px',
      borderRadius: '11px',
      border: '1px solid var(--border-glass)',
      gap: '2px',
      width: '100%',
      boxSizing: 'border-box',
      flexShrink: 0,
      ...style
    }}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            onClick={() => {
              if (onHaptic) onHaptic(12);
              onChange(tab.id);
            }}
            style={{
              flex: 1,
              background: isActive ? 'rgba(0, 229, 255, 0.2)' : 'transparent',
              border: isActive ? '1px solid var(--accent-cyan)' : '1px solid transparent',
              color: isActive ? 'var(--accent-cyan)' : 'var(--text-secondary)',
              borderRadius: '9px',
              padding: size === 'sm' ? '4px 6px' : '6px 12px',
              fontSize: size === 'sm' ? '11px' : '12px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease'
            }}
          >
            {Icon && <Icon size={size === 'sm' ? 13 : 15} style={{ flexShrink: 0 }} />}
            <span className="tab-label-full">{tab.label}</span>
            {tab.shortLabel && <span className="tab-label-short">{tab.shortLabel}</span>}
          </button>
        );
      })}
    </div>
  );
}
