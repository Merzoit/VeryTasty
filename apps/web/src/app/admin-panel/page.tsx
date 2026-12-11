'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOrders, useMenuItems, usePromotions, useLoyaltyBalance } from '@/hooks/use-api';
import { formatPrice } from '@/lib/utils';
import type { Request as OrderType, Promotion } from '@/lib/types';

export default function AdminPanelDashboard() {
  const router = useRouter();
  const { data: orders } = useOrders(10, undefined, true);
  const { data: menuItems } = useMenuItems();
  const { data: promotions } = usePromotions();
  const { data: loyaltyData } = useLoyaltyBalance();
  const [selectedOrder, setSelectedOrder] = useState<OrderType | null>(null);

  useEffect(() => {
    const adminToken = localStorage.getItem('admin_access_token');
    if (!adminToken) {
      router.push('/admin-panel/login');
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('admin_access_token');
    router.push('/admin-panel/login');
  };

  const orderList = Array.isArray(orders) ? orders : [];
  const itemCount = Array.isArray(menuItems) ? menuItems.length : 0;
  const activePromos = Array.isArray(promotions)
    ? promotions.filter((p: Promotion) => p.status === 'active').length
    : 0;

  const recentOrders = orderList.slice(0, 5);

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { label: string; className: string }> = {
      NEW: { label: 'Новая', className: 'bg-blue-500/10 text-blue-700 dark:text-blue-300' },
      CONFIRMED: { label: 'Подтверждена', className: 'bg-amber-500/10 text-amber-800 dark:text-amber-300' },
      PREPARING: { label: 'Готовится', className: 'bg-accent/10 text-accent' },
      READY: { label: 'Готова', className: 'bg-bg-light text-success' },
      COMPLETED: { label: 'Завершена', className: 'bg-bg-light text-text-secondary' },
      CANCELLED: { label: 'Отменена', className: 'bg-red-500/10 text-red-700 dark:text-red-300' },
    };
    return configs[status] || configs.NEW;
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Панель управления</h1>
          <p className="text-text-secondary mt-1">Обзор основных показателей</p>
        </div>
        <button
          onClick={handleLogout}
          className="px-4 py-2 text-sm text-text-secondary hover:text-error transition-colors"
        >
          Выйти
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Новые заявки"
          value={String(orderList.filter((o: OrderType) => o.status === 'NEW').length)}
          subtitle="Ожидают обработки"
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
        />
        <StatCard
          label="Активные акции"
          value={String(activePromos)}
          subtitle={String(promotions?.length || 0)}
          subtitleLabel="всего акций"
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>}
        />
        <StatCard
          label="Позиций в меню"
          value={String(itemCount)}
          subtitle="блюд и напитков"
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>}
        />
        <StatCard
          label="Баланс лояльности"
          value={formatPrice(parseFloat(loyaltyData?.balance_cached || '0'))}
          subtitle="бонусов на счету"
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>}
        />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-bold text-text-primary mb-4">Быстрые действия</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <QuickAction
            title="Управление меню"
            description="Редактировать блюда, цены, категории"
            href="/admin-panel/menu"
          />
          <QuickAction
            title="Заявки"
            description={String(orderList.length)}
            subtitle="всего заявок"
            href="/admin-panel/orders"
          />
          <QuickAction
            title="Акции"
            description="Создавать и управлять акциями"
            href="/admin-panel/promo"
          />
        </div>
      </div>

      {/* Recent Orders */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-text-primary">Последние заявки</h2>
          <a href="/admin-panel/orders">
            <span className="text-sm text-accent hover:underline cursor-pointer">Все заявки →</span>
          </a>
        </div>

        {recentOrders.length > 0 ? (
          <div className="bg-surface rounded-xl border border-border overflow-hidden dark:bg-surface">
            <div className="divide-y divide-border">
              {recentOrders.map((order: OrderType) => {
                const status = getStatusConfig(order.status);
                return (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="flex items-center justify-between p-4 hover:bg-bg-light transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent font-bold text-sm">
                        #{order.id}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">
                          {new Date(order.created_at).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {order.items?.length || 0} {order.items?.length === 1 ? 'позиция' : order.items?.length && order.items?.length < 5 ? 'позиции' : 'позиций'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${status.className}`}>
                        {status.label}
                      </span>
                      <p className="text-sm font-bold text-text-primary min-w-[100px] text-right">
                        {formatPrice(parseFloat(order.total_preview))}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="bg-surface rounded-xl p-8 text-center border border-border dark:bg-surface">
            <p className="text-text-secondary">Заявок пока нет</p>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          getStatusConfig={getStatusConfig}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, subtitle, subtitleLabel, icon }: { label: string; value: string; subtitle: string; subtitleLabel?: string; icon: React.ReactNode }) {
  return (
    <div className="bg-surface rounded-xl p-5 border border-border hover:shadow-sm transition-shadow dark:bg-surface">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-text-secondary">{label}</p>
        <div className="text-accent">{icon}</div>
      </div>
      <p className="text-2xl font-bold text-text-primary">{value}</p>
      <p className="text-xs text-text-muted mt-1">
        {subtitle} {subtitleLabel && <span className="text-text-secondary">({subtitleLabel})</span>}
      </p>
    </div>
  );
}

function QuickAction({ title, description, subtitle, href }: { title: string; description: string; subtitle?: string; href: string }) {
  return (
    <a href={href} className="bg-surface rounded-xl p-5 border border-border hover:border-accent/30 transition-all duration-200 block cursor-pointer group dark:bg-surface">
      <h3 className="font-semibold text-text-primary mb-1 group-hover:text-accent transition-colors">{title}</h3>
      <p className="text-sm text-text-secondary">
        {description}
        {subtitle && <span className="block text-xs text-text-muted mt-0.5">{subtitle}</span>}
      </p>
    </a>
  );
}

function OrderDetailModal({
  order,
  onClose,
  getStatusConfig,
}: {
  order: OrderType;
  onClose: () => void;
  getStatusConfig: (status: string) => { label: string; className: string };
}) {
  const status = getStatusConfig(order.status);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl dark:bg-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-text-primary">Заказ #{order.id}</h2>
              <p className="text-sm text-text-secondary mt-1">
                {new Date(order.created_at).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-bg-light rounded-lg transition-colors">
              <svg className="w-5 h-5 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center gap-3">
            <span className={`px-4 py-2 rounded-full text-sm font-medium ${status.className}`}>
              {status.label}
            </span>
            {order.channel && (
              <span className="text-sm text-text-muted">Канал: {order.channel}</span>
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-text-primary mb-3">Состав заказа</h3>
            <div className="space-y-2">
              {order.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-bg-light/50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-text-primary">{item.name_snapshot}</p>
                    <p className="text-xs text-text-secondary">{item.qty} шт × {formatPrice(parseFloat(item.price_snapshot))}</p>
                  </div>
                  <p className="text-sm font-bold text-text-primary">
                    {formatPrice(parseFloat(item.price_snapshot) * item.qty)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-accent/5 rounded-xl p-4 border border-accent/10">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-text-primary">Итого:</span>
              <span className="text-xl font-bold text-accent">
                {formatPrice(parseFloat(order.total_preview))}
              </span>
            </div>
          </div>

          {order.comment && (
            <div>
              <h3 className="text-base font-bold text-text-primary mb-2">Комментарий</h3>
              <p className="text-sm text-text-secondary bg-bg-light/50 p-4 rounded-lg border border-border">
                {order.comment}
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-border">
            <button onClick={onClose} className="flex-1 px-6 py-3 rounded-lg font-semibold text-text-primary hover:bg-bg-light transition-colors cursor-pointer border border-border">
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
