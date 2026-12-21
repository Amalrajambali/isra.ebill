'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/formatters';
import { listInvoices } from '@/lib/invoice-api';
import type { Invoice } from '@/lib/types';

const getMonthKey = (date: string) => date.slice(0, 7);

const getCurrentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const shiftMonth = (monthKey: string, amount: number) => {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1 + amount, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonth = (monthKey: string) => {
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
};

export default function RevenueReports() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey);

  useEffect(() => {
    const fetchInvoices = async () => {
      setInvoices(await listInvoices());
      setIsLoading(false);
    };
    fetchInvoices();
  }, []);

  const currentMonth = getCurrentMonthKey();
  const monthOptions = Array.from(new Set([
    currentMonth,
    ...invoices.map((invoice) => getMonthKey(invoice.date)),
  ])).sort().reverse();
  const previousMonth = shiftMonth(selectedMonth, -1);
  const selectedInvoices = invoices.filter((invoice) => getMonthKey(invoice.date) === selectedMonth);
  const previousInvoices = invoices.filter((invoice) => getMonthKey(invoice.date) === previousMonth);
  const totalRevenue = invoices.reduce((total, invoice) => total + invoice.grandTotal, 0);
  const selectedRevenue = selectedInvoices.reduce((total, invoice) => total + invoice.grandTotal, 0);
  const previousRevenue = previousInvoices.reduce((total, invoice) => total + invoice.grandTotal, 0);
  const revenueChange = selectedRevenue - previousRevenue;
  const revenueChangePercent = previousRevenue > 0 ? (revenueChange / previousRevenue) * 100 : null;

  const isGrowth = revenueChange >= 0;
  const saleCount = (count: number) => `${count} sale${count === 1 ? '' : 's'}`;

  return (
    <Shell title="Reports" subtitle="Review monthly sales and compare growth or loss.">
      <div className="space-y-4">
        <div className="relative sm:max-w-xs">
          <select
            aria-label="Select revenue month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
            className="h-12 w-full appearance-none rounded-xl border border-input bg-card px-4 pr-11 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            {monthOptions.map((month) => (
              <option key={month} value={month}>{formatMonth(month)}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        </div>

        <section className="rounded-3xl bg-hero p-5 text-hero-foreground sm:p-7">
          <p className="font-medium text-hero-foreground/80">{formatMonth(selectedMonth)} revenue</p>
          {isLoading ? <Skeleton className="my-1 h-10 w-48 bg-white/15" /> : (
            <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight sm:text-5xl">{formatCurrency(selectedRevenue)}</p>
          )}
          <p className="mt-1 text-sm text-hero-foreground/80">{isLoading ? 'Loading report…' : saleCount(selectedInvoices.length)}</p>
        </section>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <p className="text-sm font-medium text-muted-foreground">Compared with {formatMonth(previousMonth)}</p>
            {isLoading ? <Skeleton className="mt-2 h-8 w-32" /> : (
              <>
                <p className={`mt-1 flex items-center gap-2 text-2xl font-bold tabular-nums ${isGrowth ? 'text-success' : 'text-destructive'}`}>
                  {isGrowth ? <TrendingUp className="h-6 w-6" /> : <TrendingDown className="h-6 w-6" />}
                  {isGrowth ? '+' : ''}{formatCurrency(revenueChange)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {revenueChangePercent === null
                    ? (selectedRevenue > 0 ? 'New revenue' : 'No change')
                    : `${revenueChangePercent >= 0 ? '+' : ''}${revenueChangePercent.toFixed(1)}% from previous month`}
                </p>
              </>
            )}
          </Card>
          <Card className="p-4 sm:p-5">
            <p className="text-sm font-medium text-muted-foreground">{formatMonth(previousMonth)} revenue</p>
            {isLoading ? <Skeleton className="mt-2 h-8 w-32" /> : (
              <>
                <p className="mt-1 text-2xl font-bold tabular-nums">{formatCurrency(previousRevenue)}</p>
                <p className="mt-1 text-sm text-muted-foreground">{saleCount(previousInvoices.length)}</p>
              </>
            )}
          </Card>
        </div>

        <Card className="flex items-center justify-between gap-4 p-4 sm:p-5">
          <div>
            <p className="font-semibold">All-time revenue</p>
            <p className="text-sm text-muted-foreground">{isLoading ? 'Loading…' : saleCount(invoices.length)}</p>
          </div>
          {isLoading ? <Skeleton className="h-7 w-28" /> : <p className="text-xl font-bold tabular-nums">{formatCurrency(totalRevenue)}</p>}
        </Card>
      </div>
    </Shell>
  );
}
