"use client";

import { useEffect } from 'react';

export function PwaRegister() {
  useEffect(() => {
    // Match the phone's status bar to the active theme (the festive one has its own background).
    const background = getComputedStyle(document.body).backgroundColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);

    if (!('serviceWorker' in navigator)) return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      } catch {
        // Registration should never block the app shell.
      }
    };

    register();
  }, []);

  return null;
}
