'use client';

import { useOrders, useMenuItems, usePromotions } from '@/hooks/use-api';
import { formatPrice } from '@/lib/utils';

export default function AdminStatsPage() {
  const { data: orders } = useOrders(100, undefined, true);
  const { data: menuItems } = useMenuItems();
  const { data: promotions } = usePromotions();

  const orderList = Array.isArray(orders) ? orders : [];
  const itemCount = Array.isArray(menuItems) ? menuItems.length : 0;
  const promoCount = Array.isArray(promotions) ? promotions.length : 0;

  const totalRevenue = orderList.reduce((sum: number, o: any) => {
    return sum + parseFloat(o.total_preview || '0');
  }, 0);

  const statusCounts = orderList.reduce((acc: Record<string, number>, o: any) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  const avgOrderValue = orderList.length > 0 ? totalRevenue / orderList.length : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Статистика</h1>
        <p className="text-text-secondary mt-1">Обзор основных показателей</p>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Выручка" value={formatPrice(totalRevenue)} />
        <StatCard label="Всего заказов" value={String(orderList.length)} />
        <StatCard label="Средний чек" value={formatPrice(avgOrderValue)} />
        <StatCard label="Блюд в меню" value={String(itemCount)} />
      </div>

      {/* Status Breakdown */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <h2 className="text-lg font-bold text-text-primary mb-4">Статусы заказов</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {Object.entries(statusCounts).map(([status, count]) => {
            const labels: Record<string, string> = {
              NEW: 'Новая',
              CONFIRMED: 'Подтверждена',
              PREPARING: 'Готовится',
              READY: 'Готова',
              COMPLETED: 'Завершена',
              CANCELLED: 'Отменена',
            };
            return (
              <div key={status} className="text-center">
                <p className="text-2xl font-bold text-text-primary">{count}</p>
                <p className="text-xs text-text-muted mt-1">{labels[status] || status}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Additional Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-surface rounded-xl border border-border p-6">
          <h3 className="text-base font-bold text-text-primary mb-2">Акции</h3>
          <p className="text-3xl font-bold text-accent">{promoCount}</p>
          <p className="text-sm text-text-muted mt-1">всего акций создано</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-6">
          <h3 className="text-base font-bold text-text-primary mb-2">Позиций в меню</h3>
          <p className="text-3xl font-bold text-accent">{itemCount}</p>
          <p className="text-sm text-text-muted mt-1">блюд и напитков</p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface rounded-xl p-5 border border-border">
      <p className="text-sm text-text-secondary mb-2">{label}</p>
      <p className="text-2xl font-bold text-text-primary">{value}</p>
    </div>
  );
}
