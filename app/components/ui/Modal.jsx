'use client';
import { X } from 'lucide-react';

export function Modal({
  visible,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = '440px'
}) {
  if (!visible) return null;

  return (
    <>
      <div
        className="drawer-backdrop"
        onClick={onClose}
        style={{ zIndex: 88 }}
      />
      <div
        className="floating-overlay"
        style={{ maxWidth, zIndex: 90 }}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px'
        }}>
          <div>
            {title && (
              <h3 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-cyan)', margin: 0 }}>
                {title}
              </h3>
            )}
            {subtitle && (
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}
