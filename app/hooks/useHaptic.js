'use client';
import { useCallback } from 'react';

export function useHaptic() {
  const triggerHaptic = useCallback((pattern = 15) => {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
  }, []);

  return triggerHaptic;
}
