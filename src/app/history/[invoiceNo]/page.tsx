"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { EmptyState, RowSkeletons } from '@/components/list-parts';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Check, Download, MessageCircle, ReceiptText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { buildShareMessage, buildWhatsAppUrl, downloadInvoicePdf } from '@/lib/invoice-share';
import { getInvoice } from '@/lib/invoice-api';
import type { Invoice } from '@/lib/types';

export default function InvoiceDetailsPage() {
  const params = useParams<{ invoiceNo: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const invoiceNo = decodeURIComponent(params.invoiceNo);
      setInvoice(await getInvoice(invoiceNo));
      setLoading(false);
    };

    load();
  }, [params.invoiceNo]);

  const handleShare = () => {
    if (!invoice) return;
    const pdfUrl = invoice.pdfUrl || '';

    if (!pdfUrl) {
      toast({
        variant: 'destructive',
        title: 'PDF not ready',
        description: 'This invoice does not have a public PDF link yet.',
      });
      return;
    }

    window.open(buildWhatsAppUrl(invoice.customerMobile, buildShareMessage(invoice)), '_blank', 'noreferrer');
  };

  const handleDownload = () => {
    if (!invoice) return;
    if (!invoice.pdfUrl) {
      toast({
        variant: 'destructive',
        title: 'PDF not ready',
        description: 'This invoice does not have a public PDF link yet.',
      });
      return;
    }

    downloadInvoicePdf(invoice);
  };

  return (
    <Shell
      title={invoice?.invoiceNumber || 'Invoice'}
      subtitle={invoice ? `Created on ${formatDate(invoice.date)}` : undefined}
      onBack={() => router.back()}
      action={
        <Button variant="outline" className="hidden lg:inline-flex" onClick={() => router.back()}>
          <ArrowLeft /> Back
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4 lg:mx-0">
        {loading ? (
          <Card><RowSkeletons /></Card>
        ) : !invoice ? (
          <Card><EmptyState icon={ReceiptText} title="Invoice not found" hint="It may have been deleted, or you may be offline." /></Card>
        ) : (
          <>
            <section className="rounded-3xl bg-hero p-5 text-hero-foreground sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">{invoice.customerName || 'Walk-in Customer'}</p>
                  <p className="text-hero-foreground/80">{invoice.customerMobile || 'No mobile number'}</p>
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
                  <Check className="h-4 w-4" /> Paid
                </span>
              </div>
              <p className="mt-6 text-4xl font-bold tabular-nums tracking-tight">{formatCurrency(invoice.grandTotal)}</p>
              <p className="mt-1 text-sm text-hero-foreground/80">{formatDate(invoice.date)}</p>
            </section>

            <div className="grid grid-cols-2 gap-2.5">
              <Button size="lg" onClick={handleShare} className="bg-whatsapp px-3 text-white hover:bg-whatsapp/90">
                <MessageCircle className="!size-5" /> WhatsApp
              </Button>
              <Button size="lg" variant="outline" onClick={handleDownload} className="px-3">
                <Download className="!size-5" /> PDF
              </Button>
            </div>

            <Card className="overflow-hidden">
              <h2 className="border-b px-4 py-3 font-semibold">Items</h2>
              <ul className="divide-y">
                {invoice.items.map((item) => (
                  <li key={`${item.productId}-${item.productName}`} className="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="font-semibold">{item.productName}</p>
                      <p className="text-sm tabular-nums text-muted-foreground">{item.quantity} × {formatCurrency(item.price)}</p>
                    </div>
                    <p className="shrink-0 font-bold tabular-nums">{formatCurrency(item.total)}</p>
                  </li>
                ))}
              </ul>
              <dl className="space-y-2 border-t bg-muted/40 px-4 py-4 tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="font-medium">{formatCurrency(invoice.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Discount</dt>
                  <dd className="font-medium text-success">-{formatCurrency(invoice.totalDiscount)}</dd>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <dt>Total</dt>
                  <dd>{formatCurrency(invoice.grandTotal)}</dd>
                </div>
              </dl>
            </Card>
          </>
        )}
      </div>
    </Shell>
  );
}
