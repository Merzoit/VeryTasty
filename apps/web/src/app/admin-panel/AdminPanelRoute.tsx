'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export function AdminPanelRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const adminToken = localStorage.getItem('admin_access_token');
    
    // Skip check for login page
    if (pathname === '/admin-panel/login') {
      setIsReady(true);
      return;
    }

    // Check for token
    if (!adminToken) {
      router.replace('/admin-panel/login?next=' + encodeURIComponent(window.location.pathname + window.location.search));
      return;
    }

    setIsReady(true);
  }, [router, pathname]);

  if (!isReady) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto bg-accent/10 rounded-full flex items-center justify-center animate-pulse">
            <svg className="w-8 h-8 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <p className="text-text-secondary">Проверка доступа...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
