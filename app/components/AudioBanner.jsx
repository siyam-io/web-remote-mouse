'use client';
import { Volume2, VolumeX, Headphones, X, Zap } from 'lucide-react';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

export function AudioBanner({
  isStreaming,
  volume,
  latency,
  setVolume,
  onStop,
  onHaptic
}) {
  if (!isStreaming) return null;

  const presets = [100, 200, 350, 500];

  return (
    <div
      style={{
        margin: '6px 10px 4px 10px',
        padding: '8px 12px',
        background: 'rgba(19, 26, 41, 0.94)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(0, 229, 255, 0.35)',
        borderRadius: '14px',
        boxShadow: '0 4px 20px rgba(0, 229, 255, 0.12)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        zIndex: 40,
        flexShrink: 0,
        animation: 'slideDownFade 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      {/* Top Status Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            background: 'rgba(0, 229, 255, 0.18)',
            color: 'var(--accent-cyan)',
            flexShrink: 0
          }}>
            <Headphones size={14} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#ffffff',
              letterSpacing: '0.4px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}>
              PC AUDIO STREAMING
            </span>
            <span style={{ fontSize: '10px', color: 'var(--accent-cyan)' }}>
              ~{latency || 25}ms &bull; 48kHz Stereo/HD
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <span style={{
            fontSize: '11px',
            fontWeight: 700,
            color: volume > 100 ? 'var(--accent-cyan)' : 'var(--text-secondary)'
          }}>
            {volume}%
          </span>
          <Button
            onClick={() => {
              if (onHaptic) onHaptic(20);
              onStop();
            }}
            variant="danger"
            size="sm"
            style={{
              height: '26px',
              padding: '0 8px',
              fontSize: '10px',
              borderRadius: '6px'
            }}
            title="Stop PC Audio Stream"
          >
            <X size={12} style={{ marginRight: '2px' }} /> Stop
          </Button>
        </div>
      </div>

      {/* Volume Slider & Boost Presets */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={() => {
            if (onHaptic) onHaptic(15);
            setVolume(volume === 0 ? 100 : 0);
          }}
          style={{
            background: 'transparent',
            border: 'none',
            color: volume === 0 ? 'var(--text-muted)' : 'var(--accent-cyan)',
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0
          }}
          title={volume === 0 ? 'Unmute' : 'Mute'}
        >
          {volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>

        <input
          type="range"
          min="0"
          max="500"
          step="5"
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          style={{
            flex: 1,
            height: '5px',
            WebkitAppearance: 'none',
            appearance: 'none',
            background: `linear-gradient(to right, var(--accent-cyan) 0%, var(--accent-cyan) ${(volume / 500) * 100}%, rgba(255, 255, 255, 0.15) ${(volume / 500) * 100}%, rgba(255, 255, 255, 0.15) 100%)`,
            borderRadius: '3px',
            outline: 'none',
            cursor: 'pointer'
          }}
        />

        {/* Quick Boost Pills */}
        <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
          {presets.map((p) => {
            const isSelected = Math.abs(volume - p) < 5;
            return (
              <button
                key={p}
                onClick={() => {
                  if (onHaptic) onHaptic(15);
                  setVolume(p);
                }}
                style={{
                  height: '22px',
                  padding: '0 6px',
                  fontSize: '9.5px',
                  fontWeight: 600,
                  borderRadius: '5px',
                  background: isSelected ? 'var(--accent-cyan)' : 'rgba(255, 255, 255, 0.08)',
                  color: isSelected ? '#000000' : 'var(--text-secondary)',
                  border: isSelected ? '1px solid var(--accent-cyan)' : '1px solid rgba(255, 255, 255, 0.1)',
                  cursor: 'pointer',
                  transition: 'all 0.12s ease'
                }}
              >
                {p}%
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
