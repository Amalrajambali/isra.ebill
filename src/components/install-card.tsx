"use client";

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInstall } from '@/hooks/use-pwa';

const DISMISSED_KEY = 'isra-install-dismissed';

export function InstallCard() {
  const { mode, install } = useInstall();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISSED_KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);

  if (!mode || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Private mode: the card simply returns next time.
    }
  };

  return (
    <section aria-label="Install app" className="flex items-center gap-3 rounded-2xl border bg-card p-3 lg:hidden">
      <img src="/icons/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">Install the app</p>
        <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
          {mode === 'ios' ? 'Tap Share, then Add to Home Screen.' : 'Open it full screen from your home screen.'}
        </p>
      </div>
      {mode === 'prompt' && (
        <Button size="sm" onClick={install}>
          <Download /> Install
        </Button>
      )}
      <Button variant="ghost" size="icon" className="-ml-2 shrink-0" onClick={dismiss} aria-label="Dismiss">
        <X />
      </Button>
    </section>
  );
}
