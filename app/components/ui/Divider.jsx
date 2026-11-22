'use client';

export function Divider({
  orientation = 'horizontal', // 'horizontal' | 'vertical'
  margin = '8px 0',
  color = 'var(--border-glass)'
}) {
  if (orientation === 'vertical') {
    return (
      <div style={{
        width: '1px',
        alignSelf: 'stretch',
        backgroundColor: color,
        margin: '0 8px',
        flexShrink: 0
      }} />
    );
  }

  return (
    <div style={{
      width: '100%',
      height: '1px',
      backgroundColor: color,
      margin: margin,
      flexShrink: 0
    }} />
  );
}
