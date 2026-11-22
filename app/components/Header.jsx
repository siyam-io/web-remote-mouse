'use client';
import { Mic, Menu, Keyboard, MousePointer, Camera } from 'lucide-react';
import { ConnectionStatus } from './molecules/ConnectionStatus';
import { IconButton } from './ui/IconButton';

export function Header({
  connected,
  connecting,
  pcName,
  latency,
  isMicActive,
  onToggleMic,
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
        <span className="brand-text">Remote Mouse</span>
      </div>

      {/* Responsive Right: Quick Action Controls */}
      <div className="header-actions-slot">
        {/* Direct PC Mic Button */}
        <IconButton
          icon={Mic}
          onClick={onToggleMic}
          onHaptic={onHaptic}
          hapticPattern={20}
          variant={isMicActive ? 'danger' : 'default'}
          active={isMicActive}
          size="sm"
          title="Direct PC Mic"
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
