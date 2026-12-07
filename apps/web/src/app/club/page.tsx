'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useLoyaltyBalance, useLoyaltyQrToken } from '@/hooks/use-api';
import { Button } from '@/components/ui/Button';
import { LoginModal } from '@/components/ui/LoginModal';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';

export default function ClubPage() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const { data: loyalty, isLoading: loyaltyLoading } = useLoyaltyBalance();
  const { data: qrData, isLoading: qrLoading } = useLoyaltyQrToken();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const mockBalance = '500';
  const displayBalance = loyaltyLoading ? '•••' : (loyalty?.balance_cached || mockBalance);

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-12">
        <div className="skeleton h-12 w-48 rounded-lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-16 text-center md:px-6">
        <div className="mx-auto max-w-xl space-y-3">
          <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">Лояльность</p>
          <h1 className="text-h1 font-bold text-text-primary">Карта гостя</h1>
          <p className="text-body text-text-secondary">Войдите, чтобы увидеть баланс бонусов и QR-код</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" onClick={() => setShowLoginModal(true)}>Войти</Button>
          <Link href="/menu"><Button variant="secondary" size="lg">Смотреть меню</Button></Link>
        </div>
        {showLoginModal && <LoginModal onClose={() => setShowLoginModal(false)} />}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="space-y-2">
        <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">Лояльность</p>
        <h1 className="text-h1 font-bold text-text-primary">Карта гостя</h1>
        <p className="text-text-secondary">Ваш баланс бонусов и QR-код</p>
      </div>

      <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-text-muted uppercase tracking-wider">Баланс бонусов</p>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-accent/10 rounded-full flex items-center justify-center">
              <svg className="w-4 h-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <span className="text-sm text-text-secondary">{user.name || 'Гость'}</span>
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <p className="text-4xl sm:text-5xl font-bold text-text-primary">{displayBalance}</p>
          <p className="text-lg text-text-muted">бонусов</p>
        </div>
      </div>

      {/* QR Code Card */}
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <h2 className="text-lg font-bold text-text-primary mb-6">Ваш QR-код</h2>
        <div className="flex flex-col items-center space-y-4">
          {qrLoading ? (
            <div className="w-48 h-48 bg-bg-light rounded-xl flex items-center justify-center border-2 border-dashed border-border animate-pulse">
              <div className="text-center space-y-2">
                <div className="w-10 h-10 mx-auto bg-accent/10 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-accent animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
                <p className="text-sm text-text-secondary">Загрузка...</p>
              </div>
            </div>
          ) : qrData ? (
            <>
              <div className="bg-white p-5 rounded-xl shadow-sm">
                <QRCodeSVG value={qrData.token} size={192} level="H" includeMargin={true} />
              </div>
              <div className="text-center">
                <p className="text-sm text-text-secondary">Покажите сотруднику для начисления бонусов</p>
                <p className="text-sm text-text-muted mt-1">{qrData.phone || user?.phone}</p>
              </div>
            </>
          ) : (
            <div className="text-center py-8 space-y-3">
              <svg className="w-12 h-12 mx-auto text-error/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-text-secondary">Не удалось загрузить QR-код</p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button size="sm" onClick={() => window.location.reload()}>Обновить</Button>
                <button onClick={() => { logout(); window.location.href = '/'; }} className="text-accent font-semibold text-sm cursor-pointer hover:underline">
                  Выйти и войти снова
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-text-primary">Действия</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button className="cursor-pointer rounded-3xl border border-border bg-surface p-5 text-left shadow-sm transition-all duration-200 hover:shadow-md">
            <h3 className="mb-1 font-semibold text-text-primary">История бонусов →</h3>
            <p className="text-sm text-text-secondary">Просмотреть все операции</p>
          </button>
          <button className="cursor-pointer rounded-3xl border border-border bg-surface p-5 text-left shadow-sm transition-all duration-200 hover:shadow-md">
            <h3 className="mb-1 font-semibold text-text-primary">Правила программы →</h3>
            <p className="text-sm text-text-secondary">Как накапливать и списывать бонусы</p>
          </button>
        </div>
      </div>

      {/* How It Works */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-text-primary">Как это работает</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StepCard step="1" title="Покажите QR" description="Откройте карту гостя и покажите QR-код" />
          <StepCard step="2" title="Подтвердите" description="Сотрудник сканирует QR и подтверждает покупку" />
          <StepCard step="3" title="Получите бонусы" description="Бонусы автоматически начисляются на ваш счёт" />
        </div>
      </div>
    </div>
  );
}

function StepCard({ step, title, description }: { step: string; title: string; description: string }) {
  return (
    <div className="rounded-3xl border border-border bg-surface p-5">
      <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center text-lg font-bold text-accent mb-3">
        {step}
      </div>
      <h3 className="font-semibold text-text-primary mb-1">{title}</h3>
      <p className="text-sm text-text-secondary">{description}</p>
    </div>
  );
}
