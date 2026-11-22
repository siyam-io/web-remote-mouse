'use client';
import { useState } from 'react';
import { useConnection } from './hooks/useConnection';
import { useWakeLock } from './hooks/useWakeLock';
import { useHaptics } from './context/HapticContext';
import { Header } from './components/Header';
import { Trackpad } from './components/Trackpad';
import { MicOverlay } from './components/MicOverlay';
import { CamOverlay } from './components/CamOverlay';
import { VirtualKeyboard } from './components/VirtualKeyboard';
import { DrawerMenu } from './components/DrawerMenu';

export default function RemoteMousePage() {
  const {
    connected,
    connecting,
    pcName,
    latency,
    send,
    sendRaw,
    registerListener
  } = useConnection();

  const { triggerHaptic } = useHaptics();
  useWakeLock();

  const [isMicOverlayOpen, setIsMicOverlayOpen] = useState(false);
  const [isCamOverlayOpen, setIsCamOverlayOpen] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [sensitivity, setSensitivity] = useState(1.2);
  const [scrollSensitivity, setScrollSensitivity] = useState(1.0);

  return (
    <main style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Responsive Top Header */}
      <Header
        connected={connected}
        connecting={connecting}
        pcName={pcName}
        latency={latency}
        isMicActive={isMicOverlayOpen}
        onToggleMic={() => setIsMicOverlayOpen((prev) => !prev)}
        isCamActive={isCamOverlayOpen}
        onToggleCam={() => setIsCamOverlayOpen((prev) => !prev)}
        onToggleKeyboard={() => setIsKeyboardOpen((prev) => !prev)}
        onToggleMenu={() => setIsMenuOpen((prev) => !prev)}
        onHaptic={triggerHaptic}
      />

      {/* Main Touch Trackpad Surface */}
      <Trackpad
        send={send}
        onHaptic={triggerHaptic}
        sensitivity={sensitivity}
        scrollSensitivity={scrollSensitivity}
      />

      {/* Direct PC Mic Modal */}
      <MicOverlay
        visible={isMicOverlayOpen}
        onClose={() => setIsMicOverlayOpen(false)}
        send={send}
        sendRaw={sendRaw}
        onHaptic={triggerHaptic}
      />

      {/* Meeting Camera / PC Webcam Modal */}
      <CamOverlay
        visible={isCamOverlayOpen}
        onClose={() => setIsCamOverlayOpen(false)}
        sendRaw={sendRaw}
        send={send}
      />

      {/* Virtual Keyboard Modal */}
      <VirtualKeyboard
        visible={isKeyboardOpen}
        onClose={() => setIsKeyboardOpen(false)}
        send={send}
        onHaptic={triggerHaptic}
        registerListener={registerListener}
      />

      {/* Drawer Menu */}
      <DrawerMenu
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        send={send}
        sensitivity={sensitivity}
        setSensitivity={setSensitivity}
        scrollSensitivity={scrollSensitivity}
        setScrollSensitivity={setScrollSensitivity}
      />
    </main>
  );
}
