"use client";

import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState, FilterChips, RowSkeletons, SearchField } from '@/components/list-parts';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { Product, Category } from '@/lib/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { addProduct, deleteProduct, loadProducts, updateProduct } from '@/lib/product-store';
import { useToast } from '@/hooks/use-toast';

const CATEGORIES: Category[] = ['Churidar', 'Saree', 'Kurti', 'Dupatta', 'Shawl', 'Other'];

type ProductFilter = 'all' | 'low' | Category;

const FILTERS: Array<{ value: ProductFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'low', label: 'Low stock' },
  ...CATEGORIES.map((category) => ({ value: category, label: category })),
];

type ProductDraft = {
  id?: string;
  name: string;
  category: Category;
  sellingPrice: string;
  stockQuantity: string;
};

const emptyDraft: ProductDraft = {
  name: '',
  category: 'Saree',
  sellingPrice: '',
  stockQuantity: '',
};

export default function AddProducts() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<ProductFilter>('all');
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const deferredSearchTerm = useDeferredValue(searchTerm);

  useEffect(() => {
    const fetchProducts = async () => {
      setIsLoading(true);
      setProducts(await loadProducts());
      setIsLoading(false);
    };
    fetchProducts();

    const onFocus = () => {
      fetchProducts();
    };

    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const searchedProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.name.toLowerCase().includes(deferredSearchTerm.toLowerCase()) ||
          p.category.toLowerCase().includes(deferredSearchTerm.toLowerCase()) ||
          p.id.includes(deferredSearchTerm),
      ),
    [products, deferredSearchTerm],
  );

  const filteredProducts = searchedProducts.filter((p) =>
    filter === 'all' || (filter === 'low' ? p.stockQuantity < 5 : p.category === filter),
  );

  const openAddDialog = () => {
    setDraft(emptyDraft);
    setDialogOpen(true);
  };

  const openEditDialog = (product: Product) => {
    setDraft({
      id: product.id,
      name: product.name,
      category: product.category,
      sellingPrice: String(product.sellingPrice),
      stockQuantity: String(product.stockQuantity),
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!draft.name.trim()) {
      toast({
        variant: 'destructive',
        title: 'Missing name',
        description: 'Please enter a product name.',
      });
      return;
    }

    const nextProduct = {
      name: draft.name.trim(),
      category: draft.category,
      sellingPrice: Number(draft.sellingPrice) || 0,
      stockQuantity: Number(draft.stockQuantity) || 0,
    };

    setIsSaving(true);
    try {
      const nextProducts = draft.id
        ? await updateProduct({ ...nextProduct, id: draft.id })
        : await addProduct(nextProduct);

      setProducts(nextProducts);
      setDialogOpen(false);
      setDraft(emptyDraft);
      toast({
        title: draft.id ? 'Product updated' : 'Product added',
        description: `${nextProduct.name} has been saved successfully.`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    setDeletingProductId(product.id);
    try {
      const nextProducts = await deleteProduct(product.id);
      setProducts(nextProducts);
      toast({
        title: 'Product deleted',
        description: `${product.name} was removed from inventory.`,
      });
    } finally {
      setDeletingProductId(null);
    }
  };

  return (
    <Shell
      title="Products"
      subtitle="Manage boutique products, stock, and pricing from one place."
      action={<Button onClick={openAddDialog}><Plus /> Add</Button>}
    >
      <div className="space-y-4">
        <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Name, category or ID" />
        <FilterChips label="Filter products" options={FILTERS} value={filter} onChange={setFilter} />

        <Card className="overflow-hidden">
          {isLoading ? <RowSkeletons count={7} /> : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title={products.length === 0 ? 'No products yet' : 'No matching products'}
              hint={products.length === 0 ? 'Add a product to start billing it.' : 'Try another search or filter.'}
            />
          ) : (
            <ul className="divide-y">
              {filteredProducts.map((p) => (
                <li key={p.id} className="flex items-center pr-1.5">
                  <button
                    type="button"
                    onClick={() => openEditDialog(p)}
                    title={`Edit ${p.name}`}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 py-3.5 pl-4 pr-2 text-left transition-colors hover:bg-muted/50 active:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block truncate text-sm text-muted-foreground">{p.category}, #ISRA-{p.id.padStart(4, '0')}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-bold tabular-nums">{formatCurrency(p.sellingPrice)}</span>
                      <span
                        className={cn(
                          'block text-sm font-medium tabular-nums',
                          p.stockQuantity > 10 ? 'text-success' : p.stockQuantity >= 5 ? 'text-warning' : 'text-destructive',
                        )}
                      >
                        {p.stockQuantity === 0 ? 'Out of stock' : `${p.stockQuantity} in stock`}
                      </span>
                    </span>
                  </button>
                  <Button variant="ghost" size="icon" className="hidden shrink-0 text-muted-foreground sm:inline-flex" onClick={() => openEditDialog(p)} aria-label={`Edit ${p.name}`}>
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => setProductToDelete(p)}
                    disabled={deletingProductId === p.id}
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <ConfirmDialog
          open={productToDelete !== null}
          title={`Delete ${productToDelete?.name ?? 'product'}?`}
          description="It will no longer be available for billing. Past invoices are not affected."
          confirmLabel="Delete"
          onConfirm={() => productToDelete && handleDelete(productToDelete)}
          onClose={() => setProductToDelete(null)}
        />

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{draft.id ? 'Edit product' : 'Add product'}</DialogTitle>
            </DialogHeader>

            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="name">Product Name</Label>
                <Input
                  id="name"
                  value={draft.name}
                  onChange={(e) => setDraft((current) => ({ ...current, name: e.target.value }))}
                  placeholder="e.g. Silk Saree with Embroidery"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="category">Category</Label>
                  <Select
                    value={draft.category}
                    onValueChange={(value) => setDraft((current) => ({ ...current, category: value as Category }))}
                  >
                    <SelectTrigger id="category">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="price">Selling Price</Label>
                  <Input
                    id="price"
                    type="number"
                    inputMode="numeric"
                    value={draft.sellingPrice}
                    onChange={(e) => setDraft((current) => ({ ...current, sellingPrice: e.target.value }))}
                    placeholder="4500"
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="stock">{draft.id ? 'Stock' : 'Initial Stock'}</Label>
                <Input
                  id="stock"
                  type="number"
                  inputMode="numeric"
                  value={draft.stockQuantity}
                  onChange={(e) => setDraft((current) => ({ ...current, stockQuantity: e.target.value }))}
                  placeholder="10"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" size="lg" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button size="lg" onClick={handleSave} disabled={isSaving}>
                {isSaving ? 'Saving…' : draft.id ? 'Save changes' : 'Add product'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Shell>
  );
}
