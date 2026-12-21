"use client";

import React from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Save, Instagram, MapPin, Info } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function SettingsPage() {
  const { toast } = useToast();

  const handleSave = () => {
    toast({ title: 'Settings Saved', description: 'Boutique details have been updated successfully.' });
  };

  return (
    <Shell title="Settings" subtitle="Customize your boutique branding and communication.">
      <div className="space-y-4">
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Boutique details</CardTitle>
              <CardDescription>Manage how your shop appears on invoices.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="shopName">Shop Name</Label>
                <Input id="shopName" defaultValue="ISRA Ethnics" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Location Address</Label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-4 h-4 w-4 text-muted-foreground" />
                  <Textarea id="address" className="pl-10" defaultValue="Thekkummuri, Tirur, Kerala" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="ph1">Phone 1</Label>
                  <Input id="ph1" type="tel" inputMode="tel" defaultValue="8113081120" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ph2">Phone 2</Label>
                  <Input id="ph2" type="tel" inputMode="tel" defaultValue="9961264495" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Communication</CardTitle>
              <CardDescription>WhatsApp and social media settings.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="insta">Instagram Handle</Label>
                <div className="relative">
                  <Instagram className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="insta" className="pl-10" defaultValue="@isra.ethnic" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="thankyou">Default Thank You Note</Label>
                <Textarea
                  id="thankyou"
                  rows={4}
                  defaultValue={
                    'Dear Customer,\n\nThank you for shopping with ISRA Ethnics.\n\nInvoice No: ISRA-2589\nAmount: ₹4,500\n\n📄 View / Download Invoice:\nhttps://firebasestorage.googleapis.com/v0/b/your-project.appspot.com/o/invoices%2FISRA-2589.pdf?alt=media&token=your-download-token\n\nInstagram: @isra.ethnic'
                  }
                />
              </div>
              <div className="flex gap-3 rounded-xl bg-muted p-4">
                <Info className="h-5 w-5 shrink-0" />
                <p className="text-sm leading-relaxed">This message will be sent automatically to customers via WhatsApp after invoice generation.</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} size="lg" className="w-full sm:w-auto">
            <Save /> Save changes
          </Button>
        </div>
      </div>
    </Shell>
  );
}
