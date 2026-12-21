"use client";

import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Check, Download, MessageCircle, Minus, Plus, ShoppingBag, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { EmptyState, SearchField } from '@/components/list-parts';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { InvoiceItem, Customer, Product, Invoice } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { buildInvoicePdfUrl, buildShareMessage, buildWhatsAppUrl, downloadInvoicePdf } from '@/lib/invoice-share';
import { listInvoices, upsertInvoice } from '@/lib/invoice-api';
import { adjustProductStock, loadProducts } from '@/lib/product-store';
import { addCustomer, loadCustomers, upsertCustomer } from '@/lib/customer-store';
import { isVoucherActive, VOUCHER_AMOUNT, VOUCHER_END_DATE } from '@/lib/promotions';

const WALK_IN_CUSTOMER_NAME = 'Walk-in Customer';

export default function NewInvoice() {
  const { toast } = useToast();
  const router = useRouter();
  const [customer, setCustomer] = useState<Partial<Customer>>({ name: '', mobile: '', address: '' });
  const [isWalkInCustomer, setIsWalkInCustomer] = useState(false);
  const [isExistingCustomer, setIsExistingCustomer] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [successInvoice, setSuccessInvoice] = useState<Invoice | null>(null);
  const [pdfUploadStatus, setPdfUploadStatus] = useState<'idle' | 'uploaded'>('idle');
  const [applyVoucher, setApplyVoucher] = useState(false);
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const deferredCustomerSearchTerm = useDeferredValue(customerSearchTerm);
  const deferredCustomerName = useDeferredValue(customer.name ?? '');
  const deferredCustomerMobile = useDeferredValue(customer.mobile ?? '');

  const searchMatches = useMemo(() => {
    const query = deferredCustomerSearchTerm.trim().toLowerCase();
    if (!query) return [];
    const normalizedQuery = query.replace(/\D/g, '');
    return customers.filter((item) => {
      const nameMatch = item.name.toLowerCase().includes(query);
      const mobileMatch = normalizedQuery && item.mobile.replace(/\D/g, '').includes(normalizedQuery);
      return Boolean(nameMatch || mobileMatch);
    });
  }, [customers, deferredCustomerSearchTerm]);

  const normalizedCustomerMobile = deferredCustomerMobile.replace(/\D/g, '');
  const customerMatches = useMemo(() => {
    const nameQuery = deferredCustomerName.trim().toLowerCase();

    if (!nameQuery && !normalizedCustomerMobile) return [];

    return customers.filter((item) => {
      const nameMatch = nameQuery && item.name.toLowerCase().includes(nameQuery);
      const mobileMatch = normalizedCustomerMobile && item.mobile.replace(/\D/g, '').includes(normalizedCustomerMobile);
      return Boolean(nameMatch || mobileMatch);
    });
  }, [customers, deferredCustomerMobile, deferredCustomerName, normalizedCustomerMobile]);

  const exactCustomerMatch = useMemo(() => {
    const exactMobile = normalizedCustomerMobile
      ? customers.find((item) => item.mobile.replace(/\D/g, '') === normalizedCustomerMobile)
      : undefined;
    if (exactMobile) return exactMobile;

    const nameQuery = deferredCustomerName.trim().toLowerCase();
    if (!nameQuery) return undefined;

    return customers.find((item) => item.name.trim().toLowerCase() === nameQuery);
  }, [customers, deferredCustomerName, normalizedCustomerMobile]);

  useEffect(() => {
    const fetchData = async () => {
      const [nextProducts, nextCustomers] = await Promise.all([loadProducts(), loadCustomers()]);
      setProducts(nextProducts);
      setCustomers(nextCustomers);
      setIsLoadingData(false);
    };

    fetchData();
    const onFocus = () => {
      fetchData();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const generateUniqueInvoiceNumber = async () => {
    const existingNumbers = new Set((await listInvoices()).map((invoice) => invoice.invoiceNumber));
    let candidate = '';

    do {
      candidate = `ISRA-${Math.floor(1000 + Math.random() * 9000)}`;
    } while (existingNumbers.has(candidate));

    return candidate;
  };

  const addItem = (product: Product) => {
    const existing = items.find(i => i.productId === product.id);
    if ((existing?.quantity ?? 0) >= product.stockQuantity) {
      toast({ variant: 'destructive', title: 'Insufficient stock', description: `Only ${product.stockQuantity} unit(s) of ${product.name} are available.` });
      return;
    }
    if (existing) {
      setItems(items.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + 1, total: (i.quantity + 1) * i.price - i.discount } : i));
    } else {
      setItems([...items, {
        productId: product.id,
        productName: product.name,
        quantity: 1,
        price: product.sellingPrice,
        discount: 0,
        total: product.sellingPrice
      }]);
    }
    setSearchTerm('');
  };

  const removeItem = (id: string) => setItems(items.filter(i => i.productId !== id));

  const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const itemDiscount = items.reduce((acc, item) => acc + item.discount, 0);
  const voucherAvailable = isVoucherActive();
  const voucherDiscount = voucherAvailable && applyVoucher
    ? Math.min(VOUCHER_AMOUNT, Math.max(0, subtotal - itemDiscount))
    : 0;
  const totalDiscount = itemDiscount + voucherDiscount;
  const grandTotal = subtotal - totalDiscount;

  const handleGenerateInvoice = async () => {
    const rawName = isWalkInCustomer ? '' : customer.name?.trim() || '';
    const normalizedMobile = isWalkInCustomer ? '' : (customer.mobile || '').replace(/\D/g, '');
    if (items.length === 0) {
      toast({ variant: 'destructive', title: 'Product required', description: 'Select at least one product before generating the invoice.' });
      return;
    }

    if (!isWalkInCustomer && !rawName) {
      toast({ variant: 'destructive', title: 'Customer name required', description: 'Enter the customer name, or select Walk-in customer.' });
      return;
    }

    if (!isWalkInCustomer && !normalizedMobile) {
      toast({ variant: 'destructive', title: 'Mobile number required', description: 'Enter the customer mobile number, or select Walk-in customer.' });
      return;
    }

    const invalidItem = items.find((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      return !product || !Number.isInteger(item.quantity) || item.quantity < 1 ||
        !Number.isFinite(item.price) || item.price < 0 ||
        !Number.isFinite(item.discount) || item.discount < 0 || item.discount > item.price * item.quantity ||
        item.quantity > product.stockQuantity;
    });
    if (invalidItem) {
      toast({ variant: 'destructive', title: 'Invalid invoice item', description: `${invalidItem.productName} has an invalid quantity, discount, price, or stock level. Please correct it before generating the invoice.` });
      return;
    }

    if (normalizedMobile && normalizedMobile.length !== 10) {
      toast({ variant: "destructive", title: "Invalid mobile number", description: "Customer mobile must be exactly 10 digits." });
      return;
    }

    const matchedByMobile = normalizedMobile
      ? customers.find((item) => item.mobile.replace(/\D/g, '') === normalizedMobile)
      : undefined;
    const matchedByName = rawName
      ? customers.find((item) => item.name.trim().toLowerCase() === rawName.toLowerCase())
      : undefined;
    if (matchedByMobile && matchedByName && matchedByMobile.id !== matchedByName.id) {
      toast({ variant: 'destructive', title: 'Customer details do not match', description: 'The entered name and mobile number belong to different registered customers. Select the correct customer or update the details.' });
      return;
    }

    setIsGenerating(true);
    try {
      const invoiceNumber = await generateUniqueInvoiceNumber();
      const pdfUrl = buildInvoicePdfUrl(invoiceNumber, window.location.origin);
      const today = new Date().toISOString().split('T')[0];
      const hasCustomerInfo = !isWalkInCustomer && Boolean(rawName || normalizedMobile);
      const matchedCustomer =
        hasCustomerInfo
          ? exactCustomerMatch ??
          customers.find((item) => item.name.trim().toLowerCase() === rawName.toLowerCase()) ??
          (normalizedMobile ? customers.find((item) => item.mobile.replace(/\D/g, '') === normalizedMobile) : undefined)
          : undefined;

      const savedCustomer = hasCustomerInfo
        ? await upsertCustomer({
          id: matchedCustomer?.id,
          name: rawName || matchedCustomer?.name || WALK_IN_CUSTOMER_NAME,
          mobile: normalizedMobile || matchedCustomer?.mobile || '',
          address: customer.address?.trim() || matchedCustomer?.address || '',
          notes: matchedCustomer?.notes,
          totalOrders: (matchedCustomer?.totalOrders ?? 0) + 1,
          lastPurchaseDate: today,
        })
        : {
          id: '',
          name: WALK_IN_CUSTOMER_NAME,
          mobile: '',
          address: '',
          totalOrders: 0,
        };

      if (hasCustomerInfo) {
        setCustomers(await loadCustomers());
        setCustomer(savedCustomer);
        setIsExistingCustomer(true);
      } else {
        setCustomer({ name: '', mobile: '', address: '' });
        setIsExistingCustomer(false);
      }

      const invoice: Invoice = {
        id: Math.random().toString(36).substr(2, 9),
        invoiceNumber,
        date: new Date().toISOString().split('T')[0],
        customerId: savedCustomer.id,
        customerName: savedCustomer.name,
        customerMobile: savedCustomer.mobile,
        customerAddress: savedCustomer.address || '',
        items,
        subtotal,
        totalDiscount,
        ...(voucherDiscount > 0 ? { voucherDiscount } : {}),
        grandTotal,
        pdfUrl,
        pdfUploadStatus: 'uploaded',
      };

      await upsertInvoice(invoice);
      await adjustProductStock(items.map((item) => ({ productId: item.productId, delta: -item.quantity })));
      setProducts(await loadProducts());
      setSuccessInvoice(invoice);
      setPdfUploadStatus('uploaded');
    } catch (error) {
      console.error('Failed to generate invoice:', error);
      toast({ variant: 'destructive', title: 'Invoice generation failed', description: 'The invoice could not be saved. Please try again.' });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectCustomer = (selected: Customer) => {
    setCustomer(selected);
    setIsExistingCustomer(true);
    toast({
      title: 'Customer selected',
      description: `${selected.name} has been filled in for this invoice.`,
    });
  };

  const handleAddAsNewCustomer = async () => {
    const normalizedMobile = (customer.mobile || '').replace(/\D/g, '');

    if (!customer.name?.trim() || !customer.mobile?.trim()) {
      toast({
        variant: 'destructive',
        title: 'Missing details',
        description: 'Enter customer name and mobile number first.',
      });
      return;
    }

    if (normalizedMobile.length !== 10) {
      toast({
        variant: 'destructive',
        title: 'Invalid mobile number',
        description: 'Mobile number must be exactly 10 digits.',
      });
      return;
    }

    const duplicate = customers.find((item) => item.mobile.replace(/\D/g, '') === normalizedMobile);
    if (duplicate) {
      toast({
        variant: 'destructive',
        title: 'Mobile number already registered',
        description: `Select ${duplicate.name} from the registered customer list instead.`,
      });
      return;
    }

    setIsAddingCustomer(true);
    try {
      const saved = await addCustomer({
        name: customer.name.trim(),
        mobile: normalizedMobile,
        address: customer.address?.trim() || '',
        notes: '',
      });

      setCustomers(await loadCustomers());
      setCustomer(saved);
      setIsExistingCustomer(true);
      toast({
        title: 'Customer added',
        description: `${saved.name} is now saved in the registry.`,
      });
    } finally {
      setIsAddingCustomer(false);
    }
  };

  const downloadPDF = async () => {
    if (!successInvoice) return;
    if (!successInvoice.pdfUrl) {
      toast({
        variant: 'destructive',
        title: 'PDF Not Ready',
        description: 'The public PDF link is not ready yet.',
      });
      return;
    }

    downloadInvoicePdf(successInvoice);
  };

  const handleShare = async () => {
    if (!successInvoice) return;
    if (!successInvoice.customerMobile) {
      toast({
        variant: 'destructive',
        title: 'No mobile number',
        description: 'This invoice has no customer phone number to share on WhatsApp.',
      });
      return;
    }

    if (pdfUploadStatus !== 'uploaded' || !successInvoice.pdfUrl) {
      toast({
        variant: 'destructive',
        title: 'PDF Not Ready',
        description: 'WhatsApp sharing is disabled until the public PDF link is ready.',
      });
      return;
    }

    const message = buildShareMessage(successInvoice);
    window.open(buildWhatsAppUrl(successInvoice.customerMobile, message), '_blank');
  };

  const startNewInvoice = () => {
    setSuccessInvoice(null);
    setCustomer({ name: '', mobile: '', address: '' });
    setIsWalkInCustomer(false);
    setIsExistingCustomer(false);
    setCustomerSearchTerm('');
    setItems([]);
    setApplyVoucher(false);
  };

  const changeQuantity = (item: InvoiceItem, delta: number) => {
    const quantity = Math.max(1, item.quantity + delta);
    if (delta > 0) {
      const product = products.find((candidate) => candidate.id === item.productId);
      if (!product || item.quantity >= product.stockQuantity) {
        toast({ variant: 'destructive', title: 'Insufficient stock', description: `Only ${product?.stockQuantity ?? 0} unit(s) of ${item.productName} are available.` });
        return;
      }
    }
    setItems(items.map(i => i.productId === item.productId ? { ...i, quantity, total: quantity * i.price - i.discount } : i));
  };

  const changeDiscount = (item: InvoiceItem, rawValue: string) => {
    const val = rawValue === '' ? 0 : Number(rawValue);
    const maxDiscount = item.price * item.quantity;
    if (!Number.isFinite(val) || val < 0 || val > maxDiscount) {
      toast({ variant: 'destructive', title: 'Invalid discount', description: `Discount must be between 0 and ${formatCurrency(maxDiscount)}.` });
      return;
    }
    setItems(items.map(i => i.productId === item.productId ? { ...i, discount: val, total: i.quantity * i.price - val } : i));
  };

  if (successInvoice) {
    return (
      <Shell title="Invoice ready">
        <div className="mx-auto max-w-lg space-y-4">
          <section className="rounded-3xl bg-hero px-5 py-8 text-center text-hero-foreground">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold text-[#1d0713]">
              <Check className="h-8 w-8" strokeWidth={3} />
            </span>
            <p className="mt-5 text-4xl font-bold tabular-nums tracking-tight">{formatCurrency(successInvoice.grandTotal)}</p>
            <p className="mt-2 font-semibold">{successInvoice.customerName}</p>
            <p className="text-sm text-hero-foreground/80">
              {successInvoice.invoiceNumber}, {successInvoice.items.length} {successInvoice.items.length === 1 ? 'item' : 'items'}, {formatDate(successInvoice.date)}
            </p>
          </section>

          <div className="grid gap-2.5">
            <Button
              onClick={handleShare}
              size="lg"
              className="bg-whatsapp text-white hover:bg-whatsapp/90"
              disabled={pdfUploadStatus !== 'uploaded' || !successInvoice.pdfUrl}
            >
              <MessageCircle className="!size-5" /> Share on WhatsApp
            </Button>
            <Button onClick={downloadPDF} size="lg" variant="outline">
              <Download className="!size-5" /> Download PDF
            </Button>
            <Button onClick={startNewInvoice} size="lg" variant="ghost">
              <Plus className="!size-5" /> Create new invoice
            </Button>
          </div>

          <Card className="p-4">
            <p className="text-sm font-semibold">Public PDF link</p>
            <p className="mt-1 select-all break-all text-sm text-muted-foreground">
              {successInvoice.pdfUrl || 'Generating public PDF link...'}
            </p>
          </Card>
        </div>
      </Shell>
    );
  }

  const unitCount = items.reduce((count, item) => count + item.quantity, 0);
  const productQuery = deferredSearchTerm.trim().toLowerCase();
  const productMatches = productQuery ? products.filter((p) => p.name.toLowerCase().includes(productQuery)) : [];
  const registeredMatches = Array.from(
    new Map([...searchMatches, ...customerMatches].map((item) => [item.id, item])).values(),
  ).slice(0, 4);
  const hasCustomerDetails = isWalkInCustomer || customer.name || customer.mobile;

  return (
    <Shell
      title="New bill"
      subtitle="Add products, choose the customer, then generate the invoice."
      onBack={() => router.push('/')}
      bottomBar={
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 md:px-8">
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="text-sm text-muted-foreground">{unitCount} {unitCount === 1 ? 'item' : 'items'}</p>
            <p className="truncate text-2xl font-bold tabular-nums leading-tight">{formatCurrency(grandTotal)}</p>
          </div>
          <Button size="lg" onClick={handleGenerateInvoice} disabled={isGenerating}>
            {isGenerating ? 'Processing…' : 'Generate invoice'}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-6">
        <section aria-labelledby="products-heading" className="space-y-3">
          <h2 id="products-heading" className="px-1 text-lg font-semibold">Products</h2>
          <div className="relative z-10">
            <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Search products to add" />
            {productQuery && (
              <div className="absolute mt-2 max-h-72 w-full overflow-y-auto overscroll-contain rounded-2xl border bg-popover shadow-xl">
                {isLoadingData ? <p className="p-4 text-muted-foreground">Loading products…</p> : productMatches.length === 0 ? (
                  <p className="p-4 text-muted-foreground">No products match “{searchTerm.trim()}”.</p>
                ) : productMatches.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="flex min-h-16 w-full items-center justify-between gap-3 border-b px-4 py-2.5 text-left last:border-0 hover:bg-muted/50 active:bg-muted"
                    onClick={() => addItem(p)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className={cn('block text-sm', p.stockQuantity === 0 ? 'text-destructive' : 'text-muted-foreground')}>
                        {p.category}, {p.stockQuantity === 0 ? 'out of stock' : `${p.stockQuantity} in stock`}
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">{formatCurrency(p.sellingPrice)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Card className="overflow-hidden">
            {items.length === 0 ? (
              <EmptyState icon={ShoppingBag} title="No products added" hint="Search above and tap a product to add it to this bill." />
            ) : (
              <ul className="divide-y">
                {items.map((item) => (
                  <li key={item.productId} className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{item.productName}</p>
                        <p className="text-sm tabular-nums text-muted-foreground">{formatCurrency(item.price)} each</p>
                      </div>
                      <p className="shrink-0 text-lg font-bold tabular-nums">{formatCurrency(item.total)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-xl bg-muted" role="group" aria-label={`Quantity of ${item.productName}`}>
                        <Button variant="ghost" size="icon" onClick={() => changeQuantity(item, -1)} disabled={item.quantity <= 1} aria-label="Decrease quantity">
                          <Minus />
                        </Button>
                        <span className="w-7 text-center font-bold tabular-nums" aria-live="polite">{item.quantity}</span>
                        <Button variant="ghost" size="icon" onClick={() => changeQuantity(item, 1)} aria-label="Increase quantity">
                          <Plus />
                        </Button>
                      </div>
                      <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
                        Discount
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          className="h-11 w-[4.5rem] text-right tabular-nums text-foreground"
                          value={item.discount || ''}
                          placeholder="0"
                          onChange={(e) => changeDiscount(item, e.target.value)}
                        />
                      </label>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="-mr-2 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.productName}`}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <div className="space-y-5">
          <section aria-labelledby="customer-heading" className="space-y-3">
            <div className="flex min-h-7 items-center gap-2 pl-1">
              <h2 id="customer-heading" className="flex-1 text-lg font-semibold">Customer</h2>
              {hasCustomerDetails ? (
                <>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-success">
                    {isExistingCustomer ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    {isWalkInCustomer ? 'Walk-in' : isExistingCustomer ? 'Registered' : 'New customer'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-my-2 text-muted-foreground"
                    onClick={() => {
                      setIsWalkInCustomer(false);
                      setCustomer({ name: '', mobile: '', address: '' });
                      setIsExistingCustomer(false);
                      setCustomerSearchTerm('');
                    }}
                  >
                    Clear
                  </Button>
                </>
              ) : null}
            </div>

            <Card className="space-y-4 p-4">
              <label htmlFor="walk-in-customer" className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  <span className="block font-semibold">Walk-in customer</span>
                  <span className="block text-sm text-muted-foreground">Bill without a name or number. Still counted in reports.</span>
                </span>
                <Switch
                  id="walk-in-customer"
                  checked={isWalkInCustomer}
                  onCheckedChange={(enabled) => {
                    setIsWalkInCustomer(enabled);
                    if (enabled) {
                      setCustomer({ name: '', mobile: '', address: '' });
                      setIsExistingCustomer(false);
                      setCustomerSearchTerm('');
                    }
                  }}
                />
              </label>

              {!isWalkInCustomer && (
                <div className="space-y-4 border-t pt-4">
                  <SearchField value={customerSearchTerm} onChange={setCustomerSearchTerm} placeholder="Find registered customer" />

                  {!isExistingCustomer && registeredMatches.length > 0 && (
                    <div>
                      <p className="mb-2 text-sm font-semibold">Already registered, tap to select</p>
                      <div className="overflow-hidden rounded-xl border">
                        {registeredMatches.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="flex min-h-14 w-full items-center justify-between gap-3 border-b px-3.5 py-2 text-left last:border-0 hover:bg-muted/50 active:bg-muted"
                            onClick={() => {
                              handleSelectCustomer(item);
                              setCustomerSearchTerm('');
                            }}
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">{item.name}</span>
                              <span className="block text-sm tabular-nums text-muted-foreground">{item.mobile}</span>
                            </span>
                            <span className="text-sm font-semibold text-secondary">Select</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="mobile">Mobile number</Label>
                    <Input
                      id="mobile"
                      type="tel"
                      placeholder="10 digits"
                      inputMode="numeric"
                      maxLength={10}
                      value={customer.mobile || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setCustomer({ ...customer, mobile: val });

                        // Auto-link if exact mobile match is typed
                        if (val.length === 10) {
                          const exactMatch = customers.find(c => c.mobile.replace(/\D/g, '') === val);
                          if (exactMatch) {
                            setCustomer(exactMatch);
                            setIsExistingCustomer(true);
                            toast({
                              title: 'Registered customer loaded',
                              description: `${exactMatch.name} has been auto-filled.`,
                            });
                            return;
                          }
                        }
                        setIsExistingCustomer(false);
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="name">Customer name</Label>
                    <Input
                      id="name"
                      placeholder="Full name"
                      autoCapitalize="words"
                      value={customer.name || ''}
                      onChange={(e) => {
                        setCustomer({ ...customer, name: e.target.value });
                        setIsExistingCustomer(false);
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="address">Address (optional)</Label>
                    <Input
                      id="address"
                      placeholder="City or area"
                      autoCapitalize="words"
                      value={customer.address || ''}
                      onChange={(e) => {
                        setCustomer({ ...customer, address: e.target.value });
                        setIsExistingCustomer(false);
                      }}
                    />
                  </div>

                  {/* Offered only when the details are complete and match nobody already registered */}
                  {!isExistingCustomer && customer.name?.trim() && customer.mobile?.replace(/\D/g, '').length === 10 && customerMatches.length === 0 && (
                    <Button variant="outline" className="w-full" onClick={handleAddAsNewCustomer} disabled={isAddingCustomer}>
                      <UserPlus /> {isAddingCustomer ? 'Adding customer…' : 'Add as new customer'}
                    </Button>
                  )}
                </div>
              )}
            </Card>
          </section>

          <section aria-labelledby="summary-heading" className="rounded-3xl bg-hero p-5 text-hero-foreground">
            <h2 id="summary-heading" className="text-lg font-semibold">Payment summary</h2>
            <dl className="mt-4 space-y-2.5 tabular-nums">
              <div className="flex justify-between">
                <dt className="text-hero-foreground/80">Subtotal</dt>
                <dd className="font-semibold">{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-hero-foreground/80">Item discount</dt>
                <dd className="font-semibold">-{formatCurrency(itemDiscount)}</dd>
              </div>
              {voucherDiscount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-hero-foreground/80">Voucher discount</dt>
                  <dd className="font-semibold">-{formatCurrency(voucherDiscount)}</dd>
                </div>
              )}
            </dl>
            {voucherAvailable && (
              <label htmlFor="voucher-discount" className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white/10 p-4">
                <span>
                  <span className="block font-semibold">Apply {formatCurrency(VOUCHER_AMOUNT)} voucher</span>
                  <span className="block text-sm text-hero-foreground/80">
                    Valid till {new Date(`${VOUCHER_END_DATE}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </span>
                <Switch
                  id="voucher-discount"
                  checked={applyVoucher}
                  onCheckedChange={setApplyVoucher}
                  className="data-[state=checked]:bg-gold data-[state=unchecked]:bg-white/30"
                />
              </label>
            )}
            <div className="mt-4 flex items-baseline justify-between border-t border-white/20 pt-4">
              <span className="font-semibold">Total</span>
              <span className="text-3xl font-bold tabular-nums">{formatCurrency(grandTotal)}</span>
            </div>
            <Button
              size="lg"
              className="mt-5 hidden w-full bg-gold text-[#1d0713] hover:bg-gold/90 xl:inline-flex"
              onClick={handleGenerateInvoice}
              disabled={isGenerating}
            >
              {isGenerating ? 'Processing…' : 'Generate invoice'}
            </Button>
          </section>
        </div>
      </div>
    </Shell>
  );
}
