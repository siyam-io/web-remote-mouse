'use client';

export function TouchRipple({ touchPoint, ripples = [] }) {
  return (
    <>
      {/* Active dragging touch point */}
      {touchPoint && (
        <div
          className="touch-point"
          style={{
            left: `${touchPoint.x}px`,
            top: `${touchPoint.y}px`
          }}
        />
      )}

      {/* Tap flash ripples */}
      {ripples.map((r) => (
        <div
          key={r.id}
          className="tap-flash"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`
          }}
        />
      ))}
    </>
  );
}
