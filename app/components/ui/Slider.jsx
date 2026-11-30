'use client';

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  accentColor = 'var(--accent-cyan)'
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>
          {label}
        </span>
        <span style={{ fontSize: '12px', fontWeight: 700, color: accentColor, fontFamily: 'monospace' }}>
          {typeof value === 'number' && Number.isFinite(value) && step < 1 ? value.toFixed(1) : value}{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{
          width: '100%',
          accentColor: accentColor,
          cursor: 'pointer',
          height: '24px',
          touchAction: 'pan-x',
          background: 'transparent'
        }}
      />
    </div>
  );
}
