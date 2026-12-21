import React, { Suspense } from 'react';
import HistoryClient from './HistoryClient';

export const dynamic = 'force-dynamic';

export default function InvoiceHistory() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <HistoryClient />
    </Suspense>
  );
}
