'use client';
import { useState } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Volume1,
  Play,
  SkipForward,
  SkipBack,
  Tv,
  SlidersHorizontal,
  Mic,
  Headphones
} from 'lucide-react';
import { TabGroup } from './ui/TabGroup';
import { Button } from './ui/Button';
import { Slider } from './ui/Slider';
import { Switch } from './ui/Switch';
import { Divider } from './ui/Divider';
import { Text } from './ui/Text';
import { useHaptics } from '../context/HapticContext';

export function DrawerMenu({
  visible,
  onClose,
  send,
  sensitivity,
  setSensitivity,
  scrollSensitivity,
  setScrollSensitivity,
  isSendingAudio,
  onOpenSendAudio,
  isRelayStreaming,
  onToggleAudioRelay,
  onOpenAudioRelay,
  relayVolume = 100,
  setRelayVolume
}) {
  const [activeTab, setActiveTab] = useState('media');
  const { hapticEnabled, toggleHaptic, hapticIntensity, setHapticIntensity, triggerHaptic } = useHaptics();

  const menuTabs = [
    { id: 'media', label: 'Media', icon: Volume2 },
    { id: 'presentation', label: 'Slides', icon: Tv },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal }
  ];

  const intensityTabs = [
    { id: 'light', label: 'Light' },
    { id: 'medium', label: 'Medium' },
    { id: 'strong', label: 'Strong' }
  ];

  if (!visible) return null;

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />

      <div className="drawer-panel">
        {/* Handle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{
            width: '40px',
            height: '4px',
            borderRadius: '2px',
            background: 'rgba(255, 255, 255, 0.25)',
            margin: '0 auto'
          }} />
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              right: '16px',
              top: '16px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab switcher using atomic TabGroup */}
        <div style={{ marginBottom: '18px' }}>
          <TabGroup
            tabs={menuTabs}
            activeTab={activeTab}
            onChange={setActiveTab}
            onHaptic={triggerHaptic}
          />
        </div>

        {/* TAB 1: Media & Audio Hub Controls */}
        {activeTab === 'media' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Playback Controls */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px' }}>
              <Button
                onClick={() => send({ type: 'media_control', action: 'prev' })}
                onHaptic={triggerHaptic}
                variant="circular"
                title="Previous Track / Slide / Video"
              >
                <SkipBack size={18} />
              </Button>

              <Button
                onClick={() => send({ type: 'media_control', action: 'playpause' })}
                onHaptic={triggerHaptic}
                variant="circular"
                style={{ width: '60px', height: '60px', borderColor: 'var(--accent-cyan)' }}
                title="Play / Pause"
              >
                <Play size={22} fill="currentColor" />
              </Button>

              <Button
                onClick={() => send({ type: 'media_control', action: 'next' })}
                onHaptic={triggerHaptic}
                variant="circular"
                title="Next Track / Slide / Video"
              >
                <SkipForward size={18} />
              </Button>
            </div>

            {/* Volume Buttons */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                onClick={() => send({ type: 'media_control', action: 'voldown' })}
                onHaptic={triggerHaptic}
                fullWidth={true}
                size="md"
              >
                <Volume1 size={16} /> Vol -
              </Button>
              <Button
                onClick={() => send({ type: 'media_control', action: 'mute' })}
                onHaptic={triggerHaptic}
                fullWidth={true}
                size="md"
              >
                <VolumeX size={16} /> Mute
              </Button>
              <Button
                onClick={() => send({ type: 'media_control', action: 'volup' })}
                onHaptic={triggerHaptic}
                fullWidth={true}
                size="md"
              >
                <Volume2 size={16} /> Vol +
              </Button>
            </div>

            <Divider margin="6px 0" />

            {/* Audio Hub (Send Audio & AudioRelay) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="caption" color="muted">Audio Hub & PC Streaming</Text>
                {isRelayStreaming && (
                  <span style={{ fontSize: '10px', color: 'var(--accent-cyan)', fontWeight: 600 }}>
                    PC Audio: Streaming Live
                  </span>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <Button
                  onClick={onOpenSendAudio}
                  onHaptic={triggerHaptic}
                  variant={isSendingAudio ? 'danger' : 'default'}
                  size="md"
                  style={{ gap: '6px' }}
                >
                  <Mic size={15} />
                  <span>{isSendingAudio ? 'Live Mic' : 'Send Audio'}</span>
                </Button>
                <Button
                  onClick={onToggleAudioRelay || onOpenAudioRelay}
                  onHaptic={triggerHaptic}
                  variant={isRelayStreaming ? 'accent' : 'default'}
                  size="md"
                  style={{ gap: '6px' }}
                >
                  <Headphones size={15} />
                  <span>{isRelayStreaming ? 'Stop Audio' : 'AudioRelay'}</span>
                </Button>
              </div>

              {/* Active AudioRelay Volume Strip when streaming */}
              {isRelayStreaming && (
                <div style={{
                  background: 'rgba(0, 229, 255, 0.08)',
                  border: '1px solid rgba(0, 229, 255, 0.25)',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  marginTop: '4px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      Phone Volume / Boost:
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                      {relayVolume}%
                    </span>
                  </div>
                  <Slider
                    value={relayVolume}
                    onChange={setRelayVolume}
                    min={0}
                    max={500}
                    step={5}
                    unit="%"
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '2px' }}>
                    {[100, 200, 500].map((val) => (
                      <button
                        key={val}
                        onClick={() => {
                          if (setRelayVolume) setRelayVolume(val);
                          triggerHaptic(15);
                        }}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '6px',
                          fontSize: '10px',
                          background: relayVolume === val ? 'var(--accent-cyan)' : 'rgba(255, 255, 255, 0.08)',
                          color: relayVolume === val ? '#000' : 'var(--text-secondary)',
                          border: 'none',
                          cursor: 'pointer'
                        }}
                      >
                        {val}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Presentation Controls */}
        {activeTab === 'presentation' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <Button
              onClick={() => send({ type: 'presentation', action: 'f5' })}
              onHaptic={triggerHaptic}
              size="lg"
            >
              Start (F5)
            </Button>
            <Button
              onClick={() => send({ type: 'presentation', action: 'escape' })}
              onHaptic={triggerHaptic}
              size="lg"
            >
              Exit (Esc)
            </Button>
            <Button
              onClick={() => send({ type: 'presentation', action: 'prev' })}
              onHaptic={triggerHaptic}
              size="lg"
            >
              ◄ Previous Slide
            </Button>
            <Button
              onClick={() => send({ type: 'presentation', action: 'next' })}
              onHaptic={triggerHaptic}
              variant="accent"
              size="lg"
            >
              Next Slide ►
            </Button>
          </div>
        )}

        {/* TAB 3: Settings */}
        {activeTab === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Sliders */}
            <Slider
              label="Cursor Sensitivity"
              value={sensitivity}
              onChange={setSensitivity}
              min={0.4}
              max={3.0}
              step={0.1}
              unit="x"
            />
            <Slider
              label="Scroll Speed"
              value={scrollSensitivity}
              onChange={setScrollSensitivity}
              min={0.4}
              max={3.0}
              step={0.1}
              unit="x"
            />

            <Divider margin="8px 0" />

            {/* Dedicated Vibration State Control */}
            <div>
              <Switch
                label="Haptic Feedback (Vibration)"
                description="Tactile pulse on taps, clicks, and keys"
                checked={hapticEnabled}
                onChange={() => {
                  toggleHaptic();
                  if (!hapticEnabled) triggerHaptic(25);
                }}
              />

              {hapticEnabled && (
                <div style={{ marginTop: '10px' }}>
                  <Text variant="caption" color="secondary" style={{ display: 'block', marginBottom: '6px' }}>
                    Vibration Intensity
                  </Text>
                  <TabGroup
                    tabs={intensityTabs}
                    activeTab={hapticIntensity}
                    onChange={(id) => {
                      setHapticIntensity(id);
                      triggerHaptic(20);
                    }}
                    size="sm"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
