'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useOrders } from '@/hooks/use-api';
import { Button } from '@/components/ui/Button';
import { LoginModal } from '@/components/ui/LoginModal';
import Image from 'next/image';
import { formatPrice } from '@/lib/utils';
import { getMenuItems } from '@/lib/api-client';
import type { Request as OrderType, MenuItem } from '@/lib/types';

export default function OrdersPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { data: orders, isLoading: ordersLoading, error } = useOrders(50);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderType | null>(null);

  useEffect(() => {
    getMenuItems().then(setMenuItems).catch(() => []);
  }, []);

  const getItemById = (id: number | null) => {
    if (!id) return null;
    const found = menuItems.find(item => item.id === id);
    return found || null;
  };

  if (authLoading) {
    return (
      <div>
        <div className="mx-auto max-w-5xl px-4 py-12 md:px-6">
          <div className="skeleton h-12 w-48 rounded-lg mb-8" />
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-32 bg-surface rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-8">
          <div className="space-y-4">
            <div className="w-20 h-20 mx-auto bg-accent/10 rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-text-primary">История заказов</h1>
            <p className="text-text-secondary">Войдите в аккаунт, чтобы отслеживать статус ваших заказов</p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" onClick={() => setShowLoginModal(true)}>Войти</Button>
            <a href="/menu"><Button variant="secondary" size="lg">Перейти в меню</Button></a>
          </div>
          {showLoginModal && <LoginModal onClose={() => setShowLoginModal(false)} />}
        </div>
      </div>
    );
  }

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { label: string; color: string; bg: string }> = {
      NEW: { label: 'Новая', color: 'text-accent', bg: 'bg-accent' },
      CONFIRMED: { label: 'Подтверждена', color: 'text-warning', bg: 'bg-warning' },
      PREPARING: { label: 'Готовится', color: 'text-accent', bg: 'bg-accent' },
      READY: { label: 'Готова', color: 'text-success', bg: 'bg-success' },
      COMPLETED: { label: 'Завершена', color: 'text-text-muted', bg: 'bg-text-muted' },
      CANCELLED: { label: 'Отменена', color: 'text-error', bg: 'bg-error' },
    };
    return configs[status] || configs.NEW;
  };

  const getStepProgress = (status: string) => {
    const steps = ['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];
    const currentIndex = steps.indexOf(status);
    return status === 'CANCELLED' ? -1 : currentIndex;
  };

  return (
    <div>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-8 sm:mb-10">
          <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">История</p>
          <h1 className="mt-2 text-h1 font-bold text-text-primary">Ваши заказы</h1>
          <p className="mt-2 text-text-secondary">Отслеживайте статус и историю ваших заказов</p>
        </div>

        {/* Orders List */}
        {ordersLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-surface rounded-xl p-6 animate-pulse">
                <div className="h-5 bg-border rounded w-1/4 mb-4" />
                <div className="h-4 bg-border rounded w-1/2 mb-3" />
                <div className="h-4 bg-border rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-20 space-y-4">
            <div className="w-16 h-16 mx-auto bg-error/10 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-lg text-text-secondary">Не удалось загрузить заказы</p>
            <Button onClick={() => window.location.reload()}>Обновить</Button>
          </div>
        ) : !orders || orders.length === 0 ? (
          <div className="text-center py-20 space-y-6">
            <div className="w-20 h-20 mx-auto bg-surface rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="space-y-2">
              <p className="text-xl font-semibold text-text-primary">Пока нет заказов</p>
              <p className="text-text-secondary">Сделайте первый заказ, и он появится здесь</p>
            </div>
            <a href="/menu">
              <Button size="lg">Перейти в меню</Button>
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusConfig = getStatusConfig(order.status);
              return (
                <OrderCard
                  key={order.id}
                  order={order}
                  statusConfig={statusConfig}
                  getItemById={getItemById}
                  onClick={() => setSelectedOrder(order)}
                  getStepProgress={getStepProgress}
                />
              );
            })}
          </div>
        )}

        {/* Order Detail Modal */}
        {selectedOrder && (
          <OrderDetailModal
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
            getStatusConfig={getStatusConfig}
            getStepProgress={getStepProgress}
            getItemById={getItemById}
          />
        )}
      </div>
    </div>
  );
}

function OrderCard({
  order,
  statusConfig,
  getItemById,
  onClick,
  getStepProgress,
}: {
  order: OrderType;
  statusConfig: { label: string; color: string; bg: string };
  getItemById: (id: number | null) => MenuItem | null;
  onClick: () => void;
  getStepProgress: (status: string) => number;
}) {
  const currentStep = getStepProgress(order.status);
  const steps = ['Новая', 'Подтверждена', 'Готовится', 'Готова', 'Завершена'];

  return (
    <div
      onClick={onClick}
      className="group cursor-pointer rounded-3xl border border-border bg-surface p-5 shadow-sm transition-all duration-300 hover:border-accent/20 hover:shadow-md"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-base font-bold text-text-primary">Заказ #{order.id}</h3>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusConfig.color} ${statusConfig.bg}/10`}>
              {statusConfig.label}
            </span>
          </div>
          <p className="text-sm text-text-secondary">
            {new Date(order.created_at).toLocaleDateString('ru-RU', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
        <div className="text-right sm:text-left">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-1">Итого</p>
          <p className="text-xl font-bold text-accent">
            {formatPrice(parseFloat(order.total_preview))}
          </p>
        </div>
      </div>

      {/* Mini progress */}
      {order.status !== 'CANCELLED' && currentStep >= 0 && (
        <div className="flex items-center gap-1.5 mt-4 pt-4 border-t border-border">
          {steps.map((step, index) => (
            <div key={step} className="flex items-center flex-1">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                index < currentStep 
                  ? 'bg-accent text-text-inverse' 
                  : index === currentStep
                  ? 'bg-accent/20 text-accent ring-2 ring-accent/30'
                  : 'bg-bg-dark/10 text-text-muted'
              }`}>
                {index + 1}
              </div>
              {index < steps.length - 1 && (
                <div className={`flex-1 h-0.5 mx-1 ${index < currentStep ? 'bg-accent' : 'bg-bg-dark/10'}`} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Items preview with images */}
      {order.items && order.items.length > 0 && (
        <div className="flex items-center gap-3 mt-4 pt-4 border-t border-border">
          {order.items.slice(0, 4).map((item) => {
            const menuItem = item.menu_item ? getItemById(item.menu_item) : null;
            return (
              <div key={item.id} className="w-10 h-10 rounded-lg overflow-hidden bg-bg-light flex-shrink-0 border border-border">
                {menuItem?.image_url ? (
                  <Image
                    src={menuItem.image_url}
                    alt={item.name_snapshot}
                    width={40}
                    height={40}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-bg-light to-bg-dark flex items-center justify-center">
                    <span className="text-sm opacity-50">🍽️</span>
                  </div>
                )}
              </div>
            );
          })}
          {order.items.length > 4 && (
            <span className="text-xs text-text-muted font-medium">+{order.items.length - 4}</span>
          )}
          <span className="text-xs text-text-muted ml-auto">
            {order.items.length} {order.items.length === 1 ? 'позиция' : order.items.length < 5 ? 'позиции' : 'позиций'}
          </span>
        </div>
      )}
    </div>
  );
}

function OrderDetailModal({
  order,
  onClose,
  getStatusConfig,
  getStepProgress,
  getItemById,
}: {
  order: OrderType;
  onClose: () => void;
  getStatusConfig: (status: string) => { label: string; color: string; bg: string };
  getStepProgress: (status: string) => number;
  getItemById: (id: number | null) => MenuItem | null;
}) {
  const statusConfig = getStatusConfig(order.status);
  const currentStep = getStepProgress(order.status);
  const steps = ['Новая', 'Подтверждена', 'Готовится', 'Готова', 'Завершена'];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex-shrink-0 border-b border-border p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-text-primary">Заказ #{order.id}</h2>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusConfig.color} ${statusConfig.bg}/10`}>
                  {statusConfig.label}
                </span>
              </div>
              <p className="text-sm text-text-secondary">
                {new Date(order.created_at).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-bg-light transition-colors rounded-lg"
              aria-label="Закрыть"
            >
              <svg className="w-5 h-5 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Progress */}
          {order.status !== 'CANCELLED' && currentStep >= 0 && (
            <div className="flex items-center justify-between">
              {steps.map((step, index) => (
                <div key={step} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold mb-1.5 transition-all ${
                      index < currentStep 
                        ? 'bg-accent text-text-inverse shadow-md' 
                        : index === currentStep
                        ? 'bg-accent/15 text-accent ring-2 ring-accent/40'
                        : 'bg-bg-dark/5 text-text-muted border border-border'
                    }`}>
                      {index + 1}
                    </div>
                    <span className={`text-[10px] text-center max-w-[60px] ${
                      index <= currentStep ? 'text-text-primary font-medium' : 'text-text-muted'
                    }`}>
                      {step}
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-1 ${index < currentStep ? 'bg-accent' : 'bg-bg-dark/10'}`} />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Items */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-text-primary">Состав заказа</h3>
            <div className="space-y-2">
              {order.items?.map((item) => (
                <OrderItemRow 
                  key={item.id} 
                  item={item} 
                  menuItem={item.menu_item ? getItemById(item.menu_item) : null} 
                />
              ))}
            </div>
          </div>

          {/* Total */}
          <div className="bg-accent/5 rounded-xl p-5 border border-accent/10">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-text-primary">Итого:</span>
              <span className="text-2xl font-bold text-accent">
                {formatPrice(parseFloat(order.total_preview))}
              </span>
            </div>
          </div>

          {/* Comment */}
          {order.comment && (
            <div className="space-y-2">
              <h3 className="text-base font-bold text-text-primary">Комментарий</h3>
              <div className="bg-bg-light/50 rounded-xl p-4 border border-border">
                <p className="text-sm text-text-secondary leading-relaxed">{order.comment}</p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <a href="/menu" className="flex-1">
              <Button className="w-full">Новый заказ</Button>
            </a>
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-xl font-semibold text-text-primary hover:bg-bg-light transition-colors cursor-pointer border border-border"
            >
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function OrderItemRow({ item, menuItem }: { item: { id: number; name_snapshot: string; price_snapshot: string; qty: number }; menuItem: MenuItem | null }) {
  return (
    <div className="flex items-center gap-4 p-3 bg-bg-light/30 rounded-xl border border-border">
      {/* Item image */}
      <div className="w-16 h-16 rounded-lg overflow-hidden bg-bg-light flex-shrink-0 border border-border">
        {menuItem?.image_url ? (
          <Image
            src={menuItem.image_url}
            alt={item.name_snapshot}
            width={64}
            height={64}
            className="object-cover w-full h-full"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-bg-light to-bg-dark flex items-center justify-center">
            <span className="text-xl opacity-40">🍽️</span>
          </div>
        )}
      </div>

      {/* Item info */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-text-primary text-sm truncate">{item.name_snapshot}</p>
        <p className="text-xs text-text-secondary mt-0.5">
          <span className="font-medium">{item.qty} шт</span>
        </p>
      </div>

      {/* Price */}
      <div className="text-right flex-shrink-0">
        <p className="font-bold text-text-primary text-sm">{formatPrice(parseFloat(item.price_snapshot) * item.qty)}</p>
        <p className="text-xs text-text-muted mt-0.5">{formatPrice(parseFloat(item.price_snapshot))} / шт</p>
      </div>
    </div>
  );
}
