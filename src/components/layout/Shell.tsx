"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft, BarChart3, ChevronRight, Download, Ellipsis, House, LogOut, Package, Plus, ReceiptText, Settings, Users, WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/components/auth-provider';
import { useInstall, useOnline } from '@/hooks/use-pwa';
import { cn } from '@/lib/utils';

type NavItem = { label: string; icon: React.ElementType; href: string };

const HOME: NavItem = { label: 'Home', icon: House, href: '/' };
const NEW_BILL: NavItem = { label: 'New bill', icon: Plus, href: '/billing' };
const HISTORY: NavItem = { label: 'History', icon: ReceiptText, href: '/history' };
const PRODUCTS: NavItem = { label: 'Products', icon: Package, href: '/inventory' };
const CUSTOMERS: NavItem = { label: 'Customers', icon: Users, href: '/customers' };
const REPORTS: NavItem = { label: 'Reports', icon: BarChart3, href: '/reports' };
const SETTINGS: NavItem = { label: 'Settings', icon: Settings, href: '/settings' };

const SIDEBAR_ITEMS = [HOME, HISTORY, PRODUCTS, CUSTOMERS, REPORTS, SETTINGS];
const MORE_ITEMS = [CUSTOMERS, REPORTS, SETTINGS];

type ShellProps = {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Primary page action, shown at the right of the header. */
  action?: React.ReactNode;
  /** Shows a back button on phones; called when it is tapped. */
  onBack?: () => void;
  /** Shows the logo in place of the title on phones. */
  showBrand?: boolean;
  /** Replaces the tab bar on phones and tablets, for focused tasks such as checkout. */
  bottomBar?: React.ReactNode;
};

function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading page">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

export function Shell({ children, title, subtitle, action, onBack, showBrand, bottomBar }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const { user, loading, logout } = useAuth();
  const { mode: installMode, install } = useInstall();
  const online = useOnline();

  useEffect(() => {
    setPendingPath(null);
  }, [pathname]);

  useEffect(() => {
    if (!loading && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [loading, pathname, router, user]);

  if (loading || (!user && pathname !== '/login')) {
    return (
      <div className="min-h-dvh bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-6xl px-4 md:px-8">
          <div className="flex h-16 items-center text-primary">
            <span className="brand-mark w-16" />
          </div>
          <PageSkeleton />
        </div>
      </div>
    );
  }

  const navigationIsPending = pendingPath !== null && pendingPath !== pathname;
  const isActive = (item: NavItem) =>
    item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const navLinkProps = (item: NavItem) => ({
    href: item.href,
    'aria-current': isActive(item) ? ('page' as const) : undefined,
    onClick: () => {
      setMoreOpen(false);
      if (item.href !== pathname) setPendingPath(item.href);
    },
  });

  const tabClass = (active: boolean) =>
    cn(
      'flex h-14 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors',
      active ? 'text-primary' : 'text-muted-foreground',
    );

  const tabIcon = (Icon: React.ElementType, active: boolean) => (
    <span className={cn('grid h-7 w-14 place-items-center rounded-full transition-colors', active && 'bg-primary/10')}>
      <Icon className="h-[1.375rem] w-[1.375rem]" strokeWidth={active ? 2.4 : 2} />
    </span>
  );

  const moreIsActive = MORE_ITEMS.some(isActive);

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card px-3 py-6 lg:flex">
        <Link {...navLinkProps(HOME)} aria-label="ISRA home" className="mb-7 px-3 text-primary">
          <span className="brand-mark w-24" />
        </Link>
        <Button asChild className="mb-4 w-full">
          <Link {...navLinkProps(NEW_BILL)}><Plus /> New bill</Link>
        </Button>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map((item) => (
            <Link
              key={item.href}
              {...navLinkProps(item)}
              className={cn(
                'flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors',
                isActive(item) ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <item.icon className="h-5 w-5" /> {item.label}
            </Link>
          ))}
        </nav>
        <Button variant="ghost" className="mt-auto justify-start px-3 text-muted-foreground" onClick={logout}>
          <LogOut /> Log out
        </Button>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-40 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:static lg:bg-transparent lg:backdrop-blur-none">
          <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-2 px-4 py-2 md:px-8 lg:pb-4 lg:pt-8">
            {onBack && (
              <Button variant="ghost" size="icon" className="-ml-2.5 shrink-0 lg:hidden" onClick={onBack} aria-label="Go back">
                <ArrowLeft className="!size-6" />
              </Button>
            )}
            <div className="min-w-0 flex-1">
              {showBrand && <span aria-hidden="true" className="brand-mark w-16 text-primary lg:hidden" />}
              <h1 className={cn('truncate text-2xl font-bold leading-tight lg:text-3xl', showBrand && 'sr-only lg:not-sr-only')}>{title}</h1>
              {subtitle && <p className="hidden text-muted-foreground lg:mt-1 lg:block">{subtitle}</p>}
            </div>
            {action}
          </div>
        </header>

        {!online && (
          <div role="status" className="mx-auto w-full max-w-6xl px-4 pb-3 md:px-8">
            <p className="flex items-center gap-2.5 rounded-xl bg-warning/10 px-3.5 py-3 text-sm font-medium text-warning">
              <WifiOff className="h-4 w-4 shrink-0" /> You’re offline. Records may be missing until you reconnect.
            </p>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-1 md:px-8" aria-busy={navigationIsPending}>
          {navigationIsPending ? <PageSkeleton /> : <div className="page-enter">{children}</div>}
        </main>

        {bottomBar ? (
          <div className="sticky bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] xl:hidden">{bottomBar}</div>
        ) : (
          <nav
            aria-label="Main"
            className="sticky bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
          >
            <div className="mx-auto grid max-w-lg grid-cols-5 px-1 py-1">
              {[HOME, HISTORY].map((item) => (
                <Link key={item.href} {...navLinkProps(item)} className={tabClass(isActive(item))}>
                  {tabIcon(item.icon, isActive(item))} {item.label}
                </Link>
              ))}
              <Link {...navLinkProps(NEW_BILL)} className={cn(tabClass(false), 'text-primary')}>
                <span className="grid h-7 w-14 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Plus className="h-5 w-5" strokeWidth={2.6} />
                </span>
                {NEW_BILL.label}
              </Link>
              <Link {...navLinkProps(PRODUCTS)} className={tabClass(isActive(PRODUCTS))}>
                {tabIcon(PRODUCTS.icon, isActive(PRODUCTS))} {PRODUCTS.label}
              </Link>
              <button type="button" className={tabClass(moreIsActive)} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
                {tabIcon(Ellipsis, moreIsActive)} More
              </button>
            </div>
          </nav>
        )}
      </div>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          // Radix skips links when picking initial focus, which would land on Log out.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          className="outline-none px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-5 lg:hidden"
        >
          <SheetHeader className="px-2 pb-3 text-left">
            <SheetTitle className="text-xl leading-10">More</SheetTitle>
            {user?.email && <p className="truncate text-sm text-muted-foreground">Signed in as {user.email}</p>}
          </SheetHeader>
          <nav aria-label="More" className="overflow-hidden rounded-2xl border bg-card">
            {MORE_ITEMS.map((item) => (
              <Link
                key={item.href}
                {...navLinkProps(item)}
                className={cn('flex h-14 items-center gap-3.5 border-b px-4 font-semibold last:border-0', isActive(item) && 'bg-primary/10 text-primary')}
              >
                <item.icon className="h-5 w-5 text-primary" />
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </Link>
            ))}
          </nav>
          {installMode === 'prompt' && (
            <Button variant="outline" size="lg" className="mt-3 w-full" onClick={install}>
              <Download /> Install app
            </Button>
          )}
          {installMode === 'ios' && (
            <p className="mt-3 rounded-2xl bg-muted px-4 py-3 text-sm">To install, tap Share in Safari, then Add to Home Screen.</p>
          )}
          <Button variant="ghost" size="lg" className="mt-2 w-full text-destructive" onClick={logout}>
            <LogOut /> Log out
          </Button>
        </SheetContent>
      </Sheet>
    </div>
  );
}
