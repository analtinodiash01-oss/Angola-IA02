import { useCallback, useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  );
}

function canUseNativeFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
  );
}

/**
 * Toggles browser Fullscreen API when supported (PC, Android, iPad) and falls back
 * to an immersive expanded viewport state on iOS iPhone Safari where element fullscreen
 * is not exposed to web apps.
 */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isImmersiveFallback, setIsImmersiveFallback] = useState<boolean>(false);

  useEffect(() => {
    const syncState = () => {
      const nativeActive = Boolean(getNativeFullscreenElement());
      setIsFullscreen(nativeActive);
      if (nativeActive) {
        setIsImmersiveFallback(false);
      }
    };

    syncState();
    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('webkitfullscreenchange', syncState);
    document.addEventListener('mozfullscreenchange', syncState);
    document.addEventListener('MSFullscreenChange', syncState);

    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('webkitfullscreenchange', syncState);
      document.removeEventListener('mozfullscreenchange', syncState);
      document.removeEventListener('MSFullscreenChange', syncState);
    };
  }, []);

  useEffect(() => {
    const active = isFullscreen || isImmersiveFallback;
    document.documentElement.classList.toggle('app-fullscreen', active);
    return () => {
      document.documentElement.classList.remove('app-fullscreen');
    };
  }, [isFullscreen, isImmersiveFallback]);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    const el = document.documentElement as FullscreenElement;

    if (isImmersiveFallback) {
      setIsImmersiveFallback(false);
      return;
    }

    if (getNativeFullscreenElement()) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        setIsFullscreen(false);
      }
      return;
    }

    if (canUseNativeFullscreen()) {
      try {
        if (el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        } else if (el.mozRequestFullScreen) {
          await el.mozRequestFullScreen();
        } else if (el.msRequestFullscreen) {
          await el.msRequestFullscreen();
        }
        return;
      } catch {
        // Fallback when iframe or browser blocks Fullscreen API.
      }
    }

    setIsImmersiveFallback(true);
  }, [isImmersiveFallback]);

  return {
    isFullscreen: isFullscreen || isImmersiveFallback,
    isImmersiveFallback,
    toggleFullscreen,
  };
}
