import type { Metadata } from 'next';
import { AdminPanelLayoutClient } from './AdminPanelLayoutClient';
import { AuthProvider } from '@/hooks/use-auth';

export const metadata: Metadata = {
  title: 'Панель управления — Особо Вкусно',
  description: 'Админ-панель для управления рестораном',
};

export default function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <AdminPanelLayoutClient>{children}</AdminPanelLayoutClient>
    </AuthProvider>
  );
}
