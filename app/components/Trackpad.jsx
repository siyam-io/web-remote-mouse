'use client';
import { useRef, useState, useCallback, useEffect } from 'react';
import { Volume1, Volume2, VolumeX, ChevronUp, ChevronDown } from 'lucide-react';
import { TouchRipple } from './ui/TouchRipple';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

export function Trackpad({ send, onHaptic, sensitivity = 1.0, scrollSensitivity = 1.0 }) {
  const trackpadRef = useRef(null);
  const scrollTrackRef = useRef(null);

  const [touchFeedback, setTouchFeedback] = useState(null);
  const [tapRipples, setTapRipples] = useState([]);
  const [scrollText, setScrollText] = useState(null);

  // Dedicated 1-Finger Scrollbar States
  const [isScrollTouching, setIsScrollTouching] = useState(false);
  const [thumbTop, setThumbTop] = useState(null);
  const scrollLastYRef = useRef(0);
  const scrollAccumulatorRef = useRef(0);
  const scrollTimerRef = useRef(null);

  // Trackpad Multi-Touch State
  const touchStateRef = useRef({
    touchCount: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    totalDistance: 0,
    lastTwoFingerY: 0,
    twoFingerAccumulator: 0
  });

  const triggerRipple = useCallback((x, y) => {
    const id = Date.now() + Math.random();
    setTapRipples((prev) => [...prev.slice(-3), { id, x, y }]);
    setTimeout(() => {
      setTapRipples((prev) => prev.filter((r) => r.id !== id));
    }, 320);
  }, []);

  // Trackpad Touch Event Handlers
  const handleTouchStart = (e) => {
    e.preventDefault();
    const touches = e.touches;
    const count = touches.length;
    const state = touchStateRef.current;
    state.touchCount = count;

    if (!trackpadRef.current) return;
    const rect = trackpadRef.current.getBoundingClientRect();

    if (count === 1) {
      const t = touches[0];
      state.startX = t.clientX;
      state.startY = t.clientY;
      state.lastX = t.clientX;
      state.lastY = t.clientY;
      state.startTime = Date.now();
      state.totalDistance = 0;

      setTouchFeedback({ x: t.clientX - rect.left, y: t.clientY - rect.top });
    } else if (count === 2) {
      setTouchFeedback(null);
      state.lastTwoFingerY = (touches[0].clientY + touches[1].clientY) / 2;
      state.twoFingerAccumulator = 0;
    } else {
      setTouchFeedback(null);
    }
  };

  const handleTouchMove = (e) => {
    e.preventDefault();
    const touches = e.touches;
    const count = touches.length;
    const state = touchStateRef.current;
    if (!trackpadRef.current) return;
    const rect = trackpadRef.current.getBoundingClientRect();

    if (count === 1) {
      const t = touches[0];
      const rawDx = t.clientX - state.lastX;
      const rawDy = t.clientY - state.lastY;
      state.totalDistance += Math.hypot(rawDx, rawDy);

      state.lastX = t.clientX;
      state.lastY = t.clientY;

      setTouchFeedback({ x: t.clientX - rect.left, y: t.clientY - rect.top });

      const dist = Math.hypot(rawDx, rawDy);
      const accel = dist > 8 ? 1.4 : (dist > 3 ? 1.15 : 1.0);
      const dx = Math.round(rawDx * sensitivity * accel);
      const dy = Math.round(rawDy * sensitivity * accel);

      if (dx !== 0 || dy !== 0) {
        send({ type: 'mouse_move', dx, dy });
      }
    } else if (count === 2) {
      const avgY = (touches[0].clientY + touches[1].clientY) / 2;
      const rawDy = avgY - state.lastTwoFingerY;
      state.lastTwoFingerY = avgY;

      state.twoFingerAccumulator += rawDy * scrollSensitivity;
      const SCROLL_THRESHOLD = 9;

      if (Math.abs(state.twoFingerAccumulator) >= SCROLL_THRESHOLD) {
        const scrollSteps = Math.trunc(state.twoFingerAccumulator / SCROLL_THRESHOLD);
        state.twoFingerAccumulator -= scrollSteps * SCROLL_THRESHOLD;

        send({ type: 'mouse_scroll', dy: scrollSteps * 40 });
        setScrollText(scrollSteps > 0 ? 'Scroll Down ↓' : 'Scroll Up ↑');
        if (onHaptic) onHaptic(12);
      }
    }
  };

  const handleTouchEnd = (e) => {
    e.preventDefault();
    const state = touchStateRef.current;
    const duration = Date.now() - state.startTime;
    const isQuickTap = duration < 240 && state.totalDistance < 10;

    if (state.touchCount === 1 && isQuickTap) {
      if (trackpadRef.current) {
        const rect = trackpadRef.current.getBoundingClientRect();
        triggerRipple(state.lastX - rect.left, state.lastY - rect.top);
      }
      send({ type: 'mouse_click', button: 'left' });
      if (onHaptic) onHaptic(25);
    } else if (state.touchCount === 2 && isQuickTap) {
      send({ type: 'mouse_click', button: 'right' });
      if (onHaptic) onHaptic([20, 20]);
    }

    setTouchFeedback(null);
    state.touchCount = e.touches.length;
  };

  // Dedicated 1-Finger Scrollbar Handlers
  const handleScrollTrackTouchStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsScrollTouching(true);
    const touch = e.touches[0];
    scrollLastYRef.current = touch.clientY;
    scrollAccumulatorRef.current = 0;

    if (scrollTrackRef.current) {
      const rect = scrollTrackRef.current.getBoundingClientRect();
      const clamped = Math.max(24, Math.min(rect.height - 24, touch.clientY - rect.top));
      setThumbTop(clamped);
    }
    if (onHaptic) onHaptic(15);
  };

  const handleScrollTrackTouchMove = (e) => {
    if (!isScrollTouching) return;
    e.preventDefault();
    e.stopPropagation();
    const touch = e.touches[0];
    const dy = touch.clientY - scrollLastYRef.current;
    scrollLastYRef.current = touch.clientY;

    if (scrollTrackRef.current) {
      const rect = scrollTrackRef.current.getBoundingClientRect();
      const clamped = Math.max(24, Math.min(rect.height - 24, touch.clientY - rect.top));
      setThumbTop(clamped);
    }

    scrollAccumulatorRef.current += dy * scrollSensitivity;
    const SCROLL_CHUNK_PX = 10;

    if (Math.abs(scrollAccumulatorRef.current) >= SCROLL_CHUNK_PX) {
      const steps = Math.trunc(scrollAccumulatorRef.current / SCROLL_CHUNK_PX);
      scrollAccumulatorRef.current -= steps * SCROLL_CHUNK_PX;

      send({ type: 'mouse_scroll', dy: steps * 40 });
      setScrollText(steps > 0 ? 'Scroll Down ↓' : 'Scroll Up ↑');
      if (onHaptic) onHaptic(8);
    }
  };

  const handleScrollTrackTouchEnd = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsScrollTouching(false);
    setThumbTop(null);
    scrollAccumulatorRef.current = 0;
  };

  const startContinuousScroll = (direction) => {
    const step = direction === 'down' ? 40 : -40;
    send({ type: 'mouse_scroll', dy: step });
    setScrollText(direction === 'down' ? 'Scroll Down ↓' : 'Scroll Up ↑');
    if (onHaptic) onHaptic(15);

    clearInterval(scrollTimerRef.current);
    scrollTimerRef.current = setInterval(() => {
      send({ type: 'mouse_scroll', dy: step });
      setScrollText(direction === 'down' ? 'Scroll Down ↓' : 'Scroll Up ↑');
      if (onHaptic) onHaptic(10);
    }, 110);
  };

  const stopContinuousScroll = () => {
    if (scrollTimerRef.current) {
      clearInterval(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!scrollText) return;
    const timer = setTimeout(() => setScrollText(null), 400);
    return () => clearTimeout(timer);
  }, [scrollText]);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
      {/* Scroll HUD Badge */}
      {scrollText && (
        <div style={{ position: 'absolute', top: '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 30 }}>
          <Badge variant="info">{scrollText}</Badge>
        </div>
      )}

      {/* Center Controller Area: Trackpad (Left) + 1-Finger Scrollbar (Right) */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'row',
        gap: '6px',
        padding: '6px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Main Touch Trackpad Surface */}
        <div
          ref={trackpadRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => setTouchFeedback(null)}
          style={{
            flex: 1,
            position: 'relative',
            background: 'radial-gradient(ellipse at center, rgba(19, 26, 41, 0.6) 0%, rgba(10, 14, 23, 0.95) 100%)',
            borderRadius: '16px',
            border: '1px solid var(--border-glass)',
            touchAction: 'none',
            overflow: 'hidden'
          }}
        >
          <TouchRipple touchPoint={touchFeedback} ripples={tapRipples} />

          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            opacity: 0.28,
            pointerEvents: 'none',
            textAlign: 'center'
          }}>
            <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '1px' }}>TRACKPAD</span>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>1-Tap: Left • 2-Tap: Right • 2-Drag: Scroll</span>
          </div>
        </div>

        {/* Dedicated Right-Side 1-Finger Scroll Bar */}
        <div style={{
          width: '42px',
          display: 'flex',
          flexDirection: 'column',
          background: isScrollTouching ? 'rgba(30, 41, 59, 0.9)' : 'rgba(19, 25, 38, 0.7)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: isScrollTouching ? '1px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
          boxShadow: isScrollTouching ? '0 0 16px rgba(0, 229, 255, 0.35)' : 'none',
          borderRadius: '16px',
          overflow: 'hidden',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          transition: 'border-color 0.18s ease, box-shadow 0.18s ease'
        }}>
          {/* Scroll Up Button */}
          <button
            onTouchStart={(e) => { e.preventDefault(); startContinuousScroll('up'); }}
            onTouchEnd={stopContinuousScroll}
            onTouchCancel={stopContinuousScroll}
            onMouseDown={() => startContinuousScroll('up')}
            onMouseUp={stopContinuousScroll}
            onMouseLeave={stopContinuousScroll}
            style={{
              height: '38px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none'
            }}
            title="Scroll Up"
          >
            <ChevronUp size={18} color="var(--accent-cyan)" />
          </button>

          {/* Scroll Track & Draggable Thumb */}
          <div
            ref={scrollTrackRef}
            onTouchStart={handleScrollTrackTouchStart}
            onTouchMove={handleScrollTrackTouchMove}
            onTouchEnd={handleScrollTrackTouchEnd}
            onTouchCancel={handleScrollTrackTouchEnd}
            style={{
              flex: 1,
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderTop: '1px solid rgba(255, 255, 255, 0.05)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
              cursor: 'ns-resize'
            }}
          >
            {/* Visual Grooves */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              alignItems: 'center',
              opacity: 0.25,
              pointerEvents: 'none'
            }}>
              <span style={{ width: '12px', height: '2px', background: 'var(--text-muted)', borderRadius: '1px' }} />
              <span style={{ width: '16px', height: '2px', background: 'var(--text-muted)', borderRadius: '1px' }} />
              <span style={{ width: '12px', height: '2px', background: 'var(--text-muted)', borderRadius: '1px' }} />
              <span style={{ width: '16px', height: '2px', background: 'var(--text-muted)', borderRadius: '1px' }} />
              <span style={{ width: '12px', height: '2px', background: 'var(--text-muted)', borderRadius: '1px' }} />
            </div>

            {/* Glowing Scroll Thumb */}
            <div style={{
              position: 'absolute',
              top: thumbTop !== null ? `${thumbTop}px` : '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '28px',
              height: '46px',
              borderRadius: '12px',
              background: isScrollTouching
                ? 'linear-gradient(180deg, rgba(0, 229, 255, 0.6) 0%, rgba(0, 100, 255, 0.7) 100%)'
                : 'rgba(0, 229, 255, 0.2)',
              border: isScrollTouching ? '1.5px solid var(--accent-cyan)' : '1px solid rgba(0, 229, 255, 0.4)',
              boxShadow: isScrollTouching ? '0 0 14px var(--accent-cyan)' : 'none',
              pointerEvents: 'none',
              transition: isScrollTouching ? 'none' : 'top 0.25s cubic-bezier(0.16, 1, 0.3, 1), background 0.15s ease'
            }} />
          </div>

          {/* Scroll Down Button */}
          <button
            onTouchStart={(e) => { e.preventDefault(); startContinuousScroll('down'); }}
            onTouchEnd={stopContinuousScroll}
            onTouchCancel={stopContinuousScroll}
            onMouseDown={() => startContinuousScroll('down')}
            onMouseUp={stopContinuousScroll}
            onMouseLeave={stopContinuousScroll}
            style={{
              height: '38px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              outline: 'none'
            }}
            title="Scroll Down"
          >
            <ChevronDown size={18} color="var(--accent-cyan)" />
          </button>
        </div>
      </div>

      {/* Quick Volume Control Strip */}
      <div style={{
        height: '36px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 8px',
        background: 'rgba(0, 0, 0, 0.45)',
        borderTop: '1px solid var(--border-glass)',
        gap: '6px'
      }}>
        <Button
          onClick={() => send({ type: 'volume', action: 'down' })}
          onHaptic={onHaptic}
          hapticPattern={15}
          size="sm"
          style={{ flex: 1, height: '28px', fontSize: '11px', gap: '4px' }}
        >
          <Volume1 size={14} /> Vol -
        </Button>
        <Button
          onClick={() => send({ type: 'volume', action: 'mute' })}
          onHaptic={onHaptic}
          hapticPattern={20}
          size="sm"
          style={{ flex: 1, height: '28px', fontSize: '11px', gap: '4px' }}
        >
          <VolumeX size={14} /> Mute
        </Button>
        <Button
          onClick={() => send({ type: 'volume', action: 'up' })}
          onHaptic={onHaptic}
          hapticPattern={15}
          size="sm"
          style={{ flex: 1, height: '28px', fontSize: '11px', gap: '4px' }}
        >
          <Volume2 size={14} /> Vol +
        </Button>
      </div>

      {/* Hardware Buttons at bottom */}
      <div style={{
        height: '56px',
        display: 'flex',
        borderTop: '1px solid var(--border-glass)',
        background: 'var(--bg-glass)',
        paddingBottom: 'var(--safe-bottom)',
        gap: '1px'
      }}>
        <Button
          onClick={() => send({ type: 'mouse_click', button: 'left' })}
          onHaptic={onHaptic}
          hapticPattern={25}
          variant="ghost"
          style={{ flex: 1, height: '100%', borderRadius: 0, borderRight: '1px solid var(--border-glass)' }}
        >
          Left Click
        </Button>
        <Button
          onClick={() => send({ type: 'mouse_click', button: 'right' })}
          onHaptic={onHaptic}
          hapticPattern={25}
          variant="ghost"
          style={{ flex: 1, height: '100%', borderRadius: 0 }}
        >
          Right Click
        </Button>
      </div>
    </div>
  );
}
