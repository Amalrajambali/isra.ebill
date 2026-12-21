"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { EmptyState, RowSkeletons, SearchField } from '@/components/list-parts';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ChartNoAxesColumn, MapPin, Pencil, Phone, Plus, ReceiptText, Users } from 'lucide-react';
import { Customer } from '@/lib/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { addCustomer, loadCustomers, updateCustomer } from '@/lib/customer-store';
import { useToast } from '@/hooks/use-toast';
import { formatDate } from '@/lib/formatters';

type CustomerDraft = {
  id?: string;
  name: string;
  mobile: string;
  address: string;
};

const emptyDraft: CustomerDraft = {
  name: '',
  mobile: '',
  address: '',
};

export default function Customers() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<CustomerDraft>(emptyDraft);

  useEffect(() => {
    const fetchCustomers = async () => {
      setIsLoading(true);
      setCustomers(await loadCustomers());
      setIsLoading(false);
    };
    fetchCustomers();

    const onFocus = () => fetchCustomers();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const filtered = useMemo(
    () =>
      customers.filter((c) => {
        const query = searchTerm.toLowerCase();
        return c.name.toLowerCase().includes(query) || c.mobile.includes(searchTerm);
      }),
    [customers, searchTerm],
  );

  const openAddDialog = () => {
    setDraft(emptyDraft);
    setDialogOpen(true);
  };

  const openEditDialog = (customer: Customer) => {
    setDraft({
      id: customer.id,
      name: customer.name,
      mobile: customer.mobile,
      address: customer.address,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const normalizedMobile = draft.mobile.replace(/\D/g, '');

    if (!draft.name.trim() || !draft.mobile.trim()) {
      toast({
        variant: 'destructive',
        title: 'Missing details',
        description: 'Please enter both customer name and mobile number.',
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

    const duplicateMobile = customers.find((customer) =>
      customer.id !== draft.id && customer.mobile.replace(/\D/g, '') === normalizedMobile,
    );
    if (duplicateMobile) {
      toast({
        variant: 'destructive',
        title: 'Mobile number already in use',
        description: `This number belongs to ${duplicateMobile.name}.`,
      });
      return;
    }

    setIsSaving(true);
    try {
      let next: Customer;
      if (draft.id) {
        const existing = customers.find((customer) => customer.id === draft.id);
        if (!existing) throw new Error('Customer no longer exists. Refresh the page and try again.');
        const updatedCustomer = {
          ...existing,
          name: draft.name.trim(),
          mobile: normalizedMobile,
          address: draft.address.trim(),
        };
        const updatedCustomers = await updateCustomer(updatedCustomer);
        next = updatedCustomers.find((customer) => customer.id === draft.id) ?? updatedCustomer;
        setCustomers(updatedCustomers);
      } else {
        next = await addCustomer({
          name: draft.name.trim(),
          mobile: normalizedMobile,
          address: draft.address.trim(),
          notes: '',
        });
        setCustomers(await loadCustomers());
      }

      setDialogOpen(false);
      setDraft(emptyDraft);
      toast({
        title: draft.id ? 'Customer updated' : 'Customer saved',
        description: draft.id ? `${next.name}'s details have been updated.` : `${next.name} has been added to the registry.`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: draft.id ? 'Customer update failed' : 'Customer save failed',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const router = useRouter();

  return (
    <Shell
      title="Customers"
      subtitle="Manage relationships and shopper preferences."
      action={<Button onClick={openAddDialog}><Plus /> Add</Button>}
    >
      <div className="space-y-4">
        <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Name or mobile number" />

        {isLoading ? (
          <Card><RowSkeletons count={6} /></Card>
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={Users}
              title={customers.length === 0 ? 'No customers yet' : 'No matching customers'}
              hint={customers.length === 0 ? 'Add one here, or enter their details on a new bill.' : 'Check the spelling, or search by mobile number.'}
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((c) => (
              <Card key={c.id} className="flex flex-col p-4">
                <div className="flex items-start gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">{c.name.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{c.name}</h2>
                    <p className="truncate text-sm text-muted-foreground">
                      {c.totalOrders} {c.totalOrders === 1 ? 'order' : 'orders'}
                      {c.lastPurchaseDate && `, last on ${formatDate(c.lastPurchaseDate)}`}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" className="-mr-2 -mt-1.5 shrink-0 text-muted-foreground" onClick={() => openEditDialog(c)} aria-label={`Edit ${c.name}`}>
                    <Pencil />
                  </Button>
                </div>
                <div className="mb-3 mt-1 text-sm">
                  <a href={`tel:${c.mobile}`} aria-label={`Call ${c.name} on ${c.mobile}`} className="flex min-h-11 items-center gap-2 font-medium tabular-nums text-secondary">
                    <Phone className="h-4 w-4 shrink-0" /> {c.mobile}
                  </a>
                  <p className="flex items-start gap-2 text-muted-foreground">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="line-clamp-2">{c.address || 'No address added'}</span>
                  </p>
                </div>
                <div className="mt-auto grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => router.push(`/history?query=${encodeURIComponent(c.mobile)}`)}>
                    <ReceiptText /> Bills
                  </Button>
                  <Button variant="outline" onClick={() => router.push(`/history?query=${encodeURIComponent(c.mobile)}&insights=1`)}>
                    <ChartNoAxesColumn /> Insights
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{draft.id ? 'Edit customer' : 'Add customer'}</DialogTitle>
            </DialogHeader>

            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="customer-name">Customer Name</Label>
                <Input
                  id="customer-name"
                  value={draft.name}
                  onChange={(e) => setDraft((current) => ({ ...current, name: e.target.value }))}
                  placeholder="Enter customer name"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="customer-mobile">Mobile Number</Label>
                <Input
                  id="customer-mobile"
                  value={draft.mobile}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(e) => setDraft((current) => ({
                    ...current,
                    mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))}
                  placeholder="10 digit mobile number"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="customer-address">Address</Label>
                <Input
                  id="customer-address"
                  value={draft.address}
                  onChange={(e) => setDraft((current) => ({ ...current, address: e.target.value }))}
                  placeholder="Area, City"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" size="lg" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button size="lg" onClick={handleSave} disabled={isSaving}>
                {isSaving ? 'Saving…' : draft.id ? 'Save changes' : 'Save customer'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Shell>
  );
}
