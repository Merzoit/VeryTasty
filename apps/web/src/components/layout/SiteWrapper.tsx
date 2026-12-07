'use client';

import { usePathname } from 'next/navigation';
import { Header, Footer } from '@/components/layout/Header';
import { ReactNode } from 'react';

export function SiteWrapper({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdminPanel = pathname?.startsWith('/admin-panel');

  if (isAdminPanel) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <Header />
      <main className="min-w-0 flex-1">{children}</main>
      <Footer />
    </div>
  );
}
