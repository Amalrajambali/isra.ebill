"use client";

import { useEffect, useState, useSyncExternalStore } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

// The browser fires this once per page load, so it is kept outside React
// where any component that mounts later can still use it.
let installPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

const setInstallPrompt = (next: InstallPromptEvent | null) => {
  installPrompt = next;
  listeners.forEach((listener) => listener());
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setInstallPrompt(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setInstallPrompt(null));
}

const subscribeInstall = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** `prompt`: the browser can show its install dialog. `ios`: needs manual steps. */
export type InstallMode = 'prompt' | 'ios' | null;

export function useInstall() {
  const prompt = useSyncExternalStore(subscribeInstall, () => installPrompt, () => null);
  const [needsIosSteps, setNeedsIosSteps] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // iPadOS reports itself as a Mac, but only the iPad has a touch screen.
    const ios =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
    setNeedsIosSteps(ios && !standalone);
  }, []);

  const mode: InstallMode = prompt ? 'prompt' : needsIosSteps ? 'ios' : null;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    // A prompt event can only be used once.
    setInstallPrompt(null);
  };

  return { mode, install };
}

const subscribeOnline = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
