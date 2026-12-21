"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth-provider';
import { Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading, signIn, signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/');
    }
  }, [loading, router, user]);

  const handleAuth = async (mode: 'signIn' | 'signUp') => {
    if (!email.trim() || !password.trim()) {
      toast({
        variant: 'destructive',
        title: 'Missing details',
        description: 'Please enter email and password.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'signIn') {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password);
      }
      router.replace('/');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Authentication failed.';
      toast({
        variant: 'destructive',
        title: mode === 'signIn' ? 'Sign in failed' : 'Sign up failed',
        description: message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#1d0713] text-[#e7bb58]" role="status" aria-label="Loading sign in">
        <span className="brand-mark w-32 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#1d0713] md:grid md:grid-cols-2">
      <section className="flex flex-1 flex-col justify-center px-6 pb-10 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-[#f8f4ee] md:p-14">
        <img src="/isra-logo-original.png" alt="ISRA Churidar & Sarees" width={1320} height={410} className="h-auto w-full max-w-[17rem] md:max-w-[22rem]" />
        <p className="mt-5 max-w-[30ch] text-lg leading-snug text-[#f8f4ee]/80 md:mt-8 md:text-xl">
          Billing, stock and customers for your boutique, in one place.
        </p>
      </section>

      <main className="rounded-t-3xl bg-background px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-8 md:flex md:items-center md:rounded-none md:p-14">
        <div className="mx-auto w-full max-w-md space-y-5">
          <h1 className="text-3xl font-bold">Sign in</h1>
          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              className="h-14"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                className="h-14 pr-14"
                enterKeyHint="go"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isSubmitting) handleAuth('signIn');
                }}
              />
              <button
                type="button"
                className="absolute right-0 top-0 grid h-14 w-14 place-items-center text-muted-foreground"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>
          <Button size="lg" className="w-full" onClick={() => handleAuth('signIn')} disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </div>
      </main>
    </div>
  );
}
