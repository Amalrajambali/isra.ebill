'use client';

import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState, FilterChips, RowSkeletons, SearchField } from '@/components/list-parts';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Download, EllipsisVertical, MessageCircle, ReceiptText, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { useToast } from '@/hooks/use-toast';
import { buildInvoicePdfUrl, buildShareMessage, buildWhatsAppUrl, downloadInvoicePdf } from '@/lib/invoice-share';
import { deleteInvoice, listInvoices } from '@/lib/invoice-api';
import type { Invoice } from '@/lib/types';

const getCustomerLabel = (invoice: Invoice) => invoice.customerName?.trim() || 'Walk-in Customer';
const getCustomerMobileLabel = (invoice: Invoice) => invoice.customerMobile?.trim() || 'No mobile number';

type Period = 'all' | 'today' | 'month';

const PERIODS: Array<{ value: Period; label: string }> = [
    { value: 'all', label: 'All time' },
    { value: 'today', label: 'Today' },
    { value: 'month', label: 'This month' },
];

export default function HistoryClient() {
    const searchParams = useSearchParams();
    const queryParam = searchParams?.get('query') ?? '';
    const insightsMode = searchParams?.get('insights') === '1';
    const [searchTerm, setSearchTerm] = useState(queryParam);
    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [period, setPeriod] = useState<Period>('all');
    const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
    const [deletingInvoiceNo, setDeletingInvoiceNo] = useState<string | null>(null);
    const { toast } = useToast();
    const deferredSearchTerm = useDeferredValue(searchTerm);

    useEffect(() => {
        const fetchInvoices = async () => {
            setInvoices(await listInvoices());
            setIsLoading(false);
        };

        fetchInvoices();
    }, []);

    useEffect(() => {
        setSearchTerm(queryParam);
    }, [queryParam]);

    useEffect(() => {
        const onStorage = async () => setInvoices(await listInvoices());
        window.addEventListener('focus', onStorage);
        return () => window.removeEventListener('focus', onStorage);
    }, []);

    const searched = useMemo(() => invoices.filter(inv => {
        const lower = deferredSearchTerm.toLowerCase();
        return (
            getCustomerLabel(inv).toLowerCase().includes(lower) ||
            inv.invoiceNumber.toLowerCase().includes(lower) ||
            getCustomerMobileLabel(inv).toLowerCase().includes(lower)
        );
    }), [invoices, deferredSearchTerm]);

    // Invoices are saved with a UTC date, so compare against the UTC date here too.
    const today = new Date().toISOString().slice(0, 10);
    const filtered = searched.filter((inv) =>
        period === 'all' || (period === 'today' ? inv.date === today : inv.date.slice(0, 7) === today.slice(0, 7)),
    );

    const resendWhatsApp = async (invoice: Invoice) => {
        const pdfUrl = invoice.pdfUrl || buildInvoicePdfUrl(invoice.invoiceNumber, window.location.origin);

        if (!pdfUrl) {
            toast({
                variant: 'destructive',
                title: 'PDF not available',
                description: 'The public PDF URL is missing for this invoice.',
            });
            return;
        }

        const message = buildShareMessage({ ...invoice, pdfUrl });
        if (!invoice.customerMobile) {
            toast({
                variant: 'destructive',
                title: 'No mobile number',
                description: 'This invoice does not have a customer phone number to send WhatsApp.',
            });
            return;
        }

        window.open(buildWhatsAppUrl(invoice.customerMobile, message), '_blank', 'noreferrer');
    };

    const downloadPdf = (invoice: Invoice) => {
        const pdfUrl = invoice.pdfUrl || buildInvoicePdfUrl(invoice.invoiceNumber, window.location.origin);

        if (!pdfUrl) {
            toast({
                variant: 'destructive',
                title: 'PDF not available',
                description: 'The public PDF URL is missing for this invoice.',
            });
            return;
        }

        downloadInvoicePdf({ ...invoice, pdfUrl });
    };

    const removeInvoice = async (invoice: Invoice) => {
        setDeletingInvoiceNo(invoice.invoiceNumber);
        try {
            const next = await deleteInvoice(invoice.invoiceNumber);
            setInvoices(next);
            toast({
                title: 'Invoice deleted',
                description: `${invoice.invoiceNumber} has been removed from history.`,
            });
        } finally {
            setDeletingInvoiceNo(null);
        }
    };

    const total = filtered.reduce((sum, inv) => sum + inv.grandTotal, 0);

    return (
        <Shell title="History" subtitle="Review and manage past boutique orders.">
            <div className="space-y-4">
                <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Invoice, customer or phone" />
                <FilterChips label="Period" options={PERIODS} value={period} onChange={setPeriod} />

                {insightsMode && filtered.length > 0 && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-3xl bg-hero p-5 text-hero-foreground sm:grid-cols-3">
                        <div className="col-span-2 sm:col-span-1">
                            <dt className="text-sm text-hero-foreground/80">Total spent</dt>
                            <dd className="text-3xl font-bold tabular-nums">{formatCurrency(total)}</dd>
                        </div>
                        <div>
                            <dt className="text-sm text-hero-foreground/80">Orders</dt>
                            <dd className="text-xl font-bold tabular-nums">{filtered.length}</dd>
                        </div>
                        <div>
                            <dt className="text-sm text-hero-foreground/80">Last order</dt>
                            <dd className="text-xl font-bold">{formatDate(filtered.map((inv) => inv.date).sort().reverse()[0])}</dd>
                        </div>
                    </dl>
                )}

                {!isLoading && !insightsMode && filtered.length > 0 && (
                    <p className="flex justify-between px-1 text-sm text-muted-foreground">
                        <span>{filtered.length} {filtered.length === 1 ? 'invoice' : 'invoices'}</span>
                        <span className="font-semibold tabular-nums text-foreground">{formatCurrency(total)}</span>
                    </p>
                )}

                <Card className="overflow-hidden">
                    {isLoading ? <RowSkeletons count={7} /> : filtered.length === 0 ? (
                        <EmptyState icon={ReceiptText} title="No invoices found" hint="Try another search or a longer period." />
                    ) : (
                        <ul className="divide-y">
                            {filtered.map((inv) => (
                                <li key={inv.id} className="flex items-center pr-1.5">
                                    <Link
                                        href={`/history/${encodeURIComponent(inv.invoiceNumber)}`}
                                        className="flex min-w-0 flex-1 items-center justify-between gap-3 py-3.5 pl-4 pr-1 transition-colors hover:bg-muted/50 active:bg-muted"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold">{getCustomerLabel(inv)}</p>
                                            <p className="truncate text-sm text-muted-foreground">{inv.invoiceNumber}, {formatDate(inv.date)}</p>
                                            <p className="truncate text-sm text-muted-foreground">{getCustomerMobileLabel(inv)}</p>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="font-bold tabular-nums">{formatCurrency(inv.grandTotal)}</p>
                                            <p className="text-sm font-medium text-success">Paid</p>
                                        </div>
                                    </Link>
                                    <DropdownMenu modal={false}>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="shrink-0 text-muted-foreground"
                                                aria-label={`Actions for ${inv.invoiceNumber}`}
                                                disabled={deletingInvoiceNo === inv.invoiceNumber}
                                            >
                                                <EllipsisVertical className="!size-5" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5">
                                            <DropdownMenuItem className="h-12 gap-3 rounded-xl px-3 text-base" onSelect={() => resendWhatsApp(inv)}>
                                                <MessageCircle className="text-whatsapp" /> Send on WhatsApp
                                            </DropdownMenuItem>
                                            <DropdownMenuItem className="h-12 gap-3 rounded-xl px-3 text-base" onSelect={() => downloadPdf(inv)}>
                                                <Download /> Download PDF
                                            </DropdownMenuItem>
                                            <DropdownMenuItem className="h-12 gap-3 rounded-xl px-3 text-base text-destructive focus:text-destructive" onSelect={() => setInvoiceToDelete(inv)}>
                                                <Trash2 /> Delete invoice
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            <ConfirmDialog
                open={invoiceToDelete !== null}
                title={`Delete ${invoiceToDelete?.invoiceNumber ?? 'invoice'}?`}
                description="This removes the invoice from your history and reports."
                confirmLabel="Delete"
                onConfirm={() => invoiceToDelete && removeInvoice(invoiceToDelete)}
                onClose={() => setInvoiceToDelete(null)}
            />
        </Shell>
    );
}
