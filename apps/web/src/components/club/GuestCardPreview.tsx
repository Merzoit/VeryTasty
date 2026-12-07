'use client';

import { useAuth } from '@/hooks/use-auth';
import { useLoyaltyBalance, useLoyaltyQrToken } from '@/hooks/use-api';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/Button';
import { LoginModal } from '@/components/ui/LoginModal';
import { useState } from 'react';
import Link from 'next/link';

export default function GuestCardPreview() {
  const { user, isLoading: authLoading } = useAuth();
  const { data: loyalty, isLoading: loyaltyLoading } = useLoyaltyBalance();
  const { data: qrData, isLoading: qrLoading } = useLoyaltyQrToken();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const mockBalance = '500';
  const displayBalance = loyaltyLoading ? '•••' : (loyalty?.balance_cached || mockBalance);
  const isLoggedIn = !!user;

  if (authLoading) {
    return (
      <section className="py-4 sm:py-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-surface rounded-xl p-6 border border-border shadow-sm">
            <div className="skeleton h-5 w-32 rounded mb-3" />
            <div className="skeleton h-10 w-40 rounded" />
          </div>
        </div>
      </section>
    );
  }

  if (!isLoggedIn) {
    return (
      <section className="py-4 sm:py-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link href="/club" className="block">
            <div className="bg-surface rounded-xl p-6 sm:p-8 shadow-sm border border-border hover:border-accent/30 transition-all duration-300 cursor-pointer">
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-3 text-center md:text-left flex-1">
                  <p className="text-sm text-text-muted uppercase tracking-wider">Программа лояльности</p>
                  <p className="text-base sm:text-body text-text-muted max-w-sm">
                    Накапливайте бонусы с каждого заказа и получайте эксклюзивные предложения
                  </p>
                  <Button size="md" className="mx-auto md:mx-0" onClick={(e) => { e.preventDefault(); setShowLoginModal(true); }}>
                    Войти
                  </Button>
                </div>
                <div className="flex-shrink-0">
                  <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </Link>
        </div>
        {showLoginModal && (
          <LoginModal onClose={() => setShowLoginModal(false)} />
        )}
      </section>
    );
  }

  return (
    <section className="py-4 sm:py-6">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-surface rounded-xl p-6 shadow-sm border border-border">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted uppercase tracking-wider">Баланс бонусов</p>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-accent/10 rounded-full flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <span className="text-sm text-text-secondary">{user.name || 'Гость'}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-text-primary">{displayBalance}</p>
                <p className="text-sm text-text-muted mt-1">бонусов на счету</p>
              </div>

              {qrLoading ? (
                <div className="w-36 h-36 bg-bg-light rounded-lg flex items-center justify-center border-2 border-dashed border-border animate-pulse">
                  <p className="text-xs text-text-secondary">Загрузка...</p>
                </div>
              ) : qrData ? (
                <div className="flex flex-col items-center">
                  <div className="bg-white p-3 rounded-lg shadow-sm">
                    <QRCodeSVG value={qrData.token} size={144} level="H" includeMargin={true} />
                  </div>
                  <p className="text-xs text-text-muted mt-2 text-center">QR-код</p>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-sm text-text-secondary">Не удалось загрузить</p>
                  <Button size="sm" onClick={() => window.location.reload()}>Обновить</Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
