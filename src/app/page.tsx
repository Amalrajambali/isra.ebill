
"use client";

import React, { useEffect, useState } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { InstallCard } from '@/components/install-card';
import { EmptyState, RowSkeletons } from '@/components/list-parts';
import { ChevronRight, Package, ReceiptText } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { loadProducts } from '@/lib/product-store';
import { loadCustomers } from '@/lib/customer-store';
import { listInvoices } from '@/lib/invoice-api';
import type { Product, Customer, Invoice } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

const getCustomerLabel = (invoice: Invoice) => invoice.customerName?.trim() || 'Walk-in Customer';

export default function Dashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      const [nextProducts, nextCustomers, nextInvoices] = await Promise.all([
        loadProducts(),
        loadCustomers(),
        listInvoices(),
      ]);

      setProducts(nextProducts);
      setCustomers(nextCustomers);
      setInvoices(nextInvoices);
      setIsLoading(false);
    };

    fetchDashboard();
  }, []);

  const totalSales = invoices.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const totalProducts = products.length;
  const totalCustomers = customers.length;
  const lowStockCount = products.filter((p) => p.stockQuantity < 5).length;
  const recentSales = invoices.slice(0, 6);
  const lowStockItems = products.filter((p) => p.stockQuantity < 10).slice(0, 6);

  const unitsInStock = products.reduce((total, product) => total + product.stockQuantity, 0);

  return (
    <Shell title="Store Overview" subtitle="Welcome back, ISRA Ethnics Manager." showBrand>
      <div className="space-y-4 lg:space-y-6">
        <InstallCard />

        <Link href="/reports" className="block rounded-3xl bg-hero p-5 text-hero-foreground transition-transform active:scale-[0.99] sm:p-7">
          <div className="flex items-center justify-between">
            <p className="font-medium text-hero-foreground/80">Total revenue</p>
            <ChevronRight className="h-5 w-5 text-hero-foreground/70" />
          </div>
          <div className="mt-1 text-4xl font-bold tabular-nums tracking-tight sm:text-5xl">
            {isLoading ? <Skeleton className="my-1 h-9 w-44 bg-white/15" /> : formatCurrency(totalSales)}
          </div>
          <p className="mt-4 text-sm font-semibold text-gold">See monthly revenue</p>
        </Link>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <StatLink href="/customers" label="Customers" value={totalCustomers} note="Registered" isLoading={isLoading} />
          <StatLink href="/inventory" label="Products" value={totalProducts} note={`${unitsInStock} units`} isLoading={isLoading} />
          <StatLink href="/inventory" label="Low stock" value={lowStockCount} note="Under 5 left" isLoading={isLoading} alert={lowStockCount > 0} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <ListSection title="Recent sales" href="/history" linkLabel="View all">
            {isLoading ? <RowSkeletons count={4} /> : recentSales.length === 0 ? (
              <EmptyState icon={ReceiptText} title="No sales yet" hint="Bills you create will show up here." />
            ) : recentSales.map((inv) => (
              <Link
                key={inv.id}
                href={`/history/${encodeURIComponent(inv.invoiceNumber)}`}
                className="flex min-h-16 items-center justify-between gap-3 border-b px-4 py-3 transition-colors last:border-0 hover:bg-muted/50 active:bg-muted"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{getCustomerLabel(inv)}</p>
                  <p className="text-sm text-muted-foreground">{inv.invoiceNumber}, {formatDate(inv.date)}</p>
                </div>
                <p className="shrink-0 font-bold tabular-nums">{formatCurrency(inv.grandTotal)}</p>
              </Link>
            ))}
          </ListSection>

          <ListSection title="Running low" href="/inventory" linkLabel="Manage">
            {isLoading ? <RowSkeletons count={4} /> : lowStockItems.length === 0 ? (
              <EmptyState icon={Package} title="Nothing running low" hint="Products with fewer than 10 units will show up here." />
            ) : lowStockItems.map((p) => (
              <div key={p.id} className="flex min-h-16 items-center justify-between gap-3 border-b px-4 py-3 last:border-0">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{p.category}</p>
                </div>
                <p className={cn('shrink-0 font-bold tabular-nums', p.stockQuantity < 5 ? 'text-destructive' : 'text-warning')}>
                  {p.stockQuantity} left
                </p>
              </div>
            ))}
          </ListSection>
        </div>
      </div>
    </Shell>
  );
}

function StatLink({ href, label, value, note, isLoading, alert }: {
  href: string;
  label: string;
  value: number;
  note: string;
  isLoading: boolean;
  alert?: boolean;
}) {
  return (
    <Link href={href} className="min-w-0 rounded-2xl border border-border/70 bg-card p-3.5 transition-transform active:scale-[0.98] sm:p-5">
      <p className="truncate text-sm font-medium text-muted-foreground">{label}</p>
      <div className={cn('mt-1 text-2xl font-bold tabular-nums sm:text-3xl', alert ? 'text-destructive' : 'text-foreground')}>
        {isLoading ? <Skeleton className="my-1 h-6 w-10" /> : value}
      </div>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{note}</p>
    </Link>
  );
}

function ListSection({ title, href, linkLabel, children }: {
  title: string;
  href: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center justify-between pl-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={href} className="flex h-11 items-center px-2 text-sm font-semibold text-secondary">{linkLabel}</Link>
      </div>
      <Card className="overflow-hidden">{children}</Card>
    </section>
  );
}
