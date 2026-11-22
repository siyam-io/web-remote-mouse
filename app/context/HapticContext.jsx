'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const HapticContext = createContext(null);

export function HapticProvider({ children }) {
  // Separate, dedicated states for vibration - OFF by default
  const [hapticEnabled, setHapticEnabled] = useState(false);
  const [hapticIntensity, setHapticIntensity] = useState('medium'); // 'light' | 'medium' | 'strong'

  // Persist and load from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('remotemouse_haptic');
      if (saved !== null) {
        setHapticEnabled(saved === 'true');
      } else {
        setHapticEnabled(false);
      }

      const savedIntensity = localStorage.getItem('remotemouse_haptic_intensity');
      if (savedIntensity && ['light', 'medium', 'strong'].includes(savedIntensity)) {
        setHapticIntensity(savedIntensity);
      }
    } catch (_) {}
  }, []);

  const toggleHaptic = useCallback(() => {
    setHapticEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('remotemouse_haptic', String(next));
      } catch (_) {}
      return next;
    });
  }, []);

  const updateIntensity = useCallback((intensity) => {
    setHapticIntensity(intensity);
    try {
      localStorage.setItem('remotemouse_haptic_intensity', intensity);
    } catch (_) {}
  }, []);

  // Dedicated trigger function respecting state and intensity
  const triggerHaptic = useCallback((pattern = 15) => {
    if (!hapticEnabled) return;
    if (typeof window === 'undefined' || !('vibrate' in navigator)) return;

    try {
      let multiplier = 1;
      if (hapticIntensity === 'light') multiplier = 0.6;
      else if (hapticIntensity === 'strong') multiplier = 1.5;

      const adjusted = Array.isArray(pattern)
        ? pattern.map((p) => Math.round(p * multiplier))
        : Math.round(pattern * multiplier);

      navigator.vibrate(adjusted);
    } catch (_) {}
  }, [hapticEnabled, hapticIntensity]);

  return (
    <HapticContext.Provider
      value={{
        hapticEnabled,
        hapticIntensity,
        toggleHaptic,
        updateIntensity,
        triggerHaptic
      }}
    >
      {children}
    </HapticContext.Provider>
  );
}

export function useHaptics() {
  const context = useContext(HapticContext);
  if (!context) {
    throw new Error('useHaptics must be used within a HapticProvider');
  }
  return context;
}
