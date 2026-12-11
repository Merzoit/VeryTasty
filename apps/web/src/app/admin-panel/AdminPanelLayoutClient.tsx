'use client';

import { AdminSidebar } from '@/components/layout/AdminSidebar';
import { ToastContainer } from '@/components/ui/Toast';
import { AdminPanelRoute } from './AdminPanelRoute';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

export function AdminPanelLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin-panel/login';

  if (isLoginPage) {
    return (
      <>
        {children}
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <div className="flex min-h-screen">
        <AdminSidebar />
        <div className="flex-1 flex flex-col">
          <header className="bg-surface border-b border-border h-20 flex items-center px-8 sticky top-0 z-10 dark:bg-surface">
            <div className="flex items-center gap-4">
              <h1 className="text-xl font-bold text-text-primary">Панель управления</h1><Link href="/admin-panel/delivery" className="text-sm text-accent underline md:hidden">Доставка</Link>
            </div>
          </header>
          <main className="flex-1 p-8 bg-bg-light text-text-primary">
            <AdminPanelRoute>{children}</AdminPanelRoute>
          </main>
        </div>
      </div>
      <ToastContainer />
    </>
  );
}
