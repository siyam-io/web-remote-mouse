'use client';
import { Mic, Headphones, Menu, Keyboard, MousePointer, Camera } from 'lucide-react';
import { ConnectionStatus } from './molecules/ConnectionStatus';
import { IconButton } from './ui/IconButton';

export function Header({
  connected,
  connecting,
  pcName,
  latency,
  isSendingAudio,
  onOpenSendAudio,
  isRelayStreaming,
  onOpenAudioRelay,
  onToggleAudioRelay,
  isCamActive,
  onToggleCam,
  onToggleKeyboard,
  onToggleMenu,
  onHaptic
}) {
  return (
    <header className="app-header">
      {/* Responsive Left: Connection Status */}
      <div className="header-status-slot">
        <ConnectionStatus
          connected={connected}
          connecting={connecting}
          pcName={pcName}
          latency={latency}
        />
      </div>

      {/* Responsive Center: Brand Indicator */}
      <div className="header-brand-slot">
        <MousePointer size={15} color="var(--accent-cyan)" />
        <span className="brand-text">Remote</span>
      </div>

      {/* Responsive Right: Quick Action Controls */}
      <div className="header-actions-slot">
        {/* Send Audio (Phone Mic -> PC) Button */}
        <IconButton
          icon={Mic}
          onClick={onOpenSendAudio}
          onHaptic={onHaptic}
          hapticPattern={20}
          variant={isSendingAudio ? 'danger' : 'default'}
          active={isSendingAudio}
          size="sm"
          title="Send Audio (Phone Mic to PC)"
        />

        {/* AudioRelay (PC Audio -> Phone Headphones) Button */}
        <IconButton
          icon={Headphones}
          onClick={onToggleAudioRelay || onOpenAudioRelay}
          onHaptic={onHaptic}
          hapticPattern={20}
          variant={isRelayStreaming ? 'accent' : 'default'}
          active={isRelayStreaming}
          size="sm"
          title={isRelayStreaming ? "PC Audio Streaming Live (Tap to Stop)" : "Listen to PC Sound on Phone (AudioRelay)"}
        />

        {/* Meeting Camera Button */}
        <IconButton
          icon={Camera}
          onClick={onToggleCam}
          onHaptic={onHaptic}
          hapticPattern={20}
          variant={isCamActive ? 'accent' : 'default'}
          active={isCamActive}
          size="sm"
          title="Meeting Camera / PC Webcam"
        />

        {/* Virtual Keyboard Button */}
        <IconButton
          icon={Keyboard}
          onClick={onToggleKeyboard}
          onHaptic={onHaptic}
          size="sm"
          title="Toggle PC Keyboard"
        />

        {/* Settings & Presentation Drawer Menu Button */}
        <IconButton
          icon={Menu}
          onClick={onToggleMenu}
          onHaptic={onHaptic}
          size="sm"
          title="Open Menu"
        />
      </div>
    </header>
  );
}
