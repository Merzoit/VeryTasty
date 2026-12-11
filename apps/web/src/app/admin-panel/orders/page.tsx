'use client';

import { useState, useMemo, useEffect } from 'react';
import { useOrders } from '@/hooks/use-api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/stores/toast-store';
import { formatPrice } from '@/lib/utils';
import type { Request as OrderType } from '@/lib/types';
import { updateOrderStatus, getOrderById } from '@/lib/api-client';

export default function AdminOrdersPage() {
  const { data: orders, isLoading, error, mutate } = useOrders(100, undefined, true);
  const { add: addToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderType | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('order');
    if (!id || !/^\d+$/.test(id)) return;
    getOrderById(Number(id), true).then(setSelectedOrder).catch(() => {
      addToast({ message: 'Не удалось открыть заказ по ссылке.', type: 'error' });
    });
  }, [addToast]);

  const [updatingStatus, setUpdatingStatus] = useState<number | null>(null);

  const orderList = Array.isArray(orders) ? orders : [];

  const handleUpdateStatus = async (orderId: number, newStatus: string) => {
    setUpdatingStatus(orderId);
    try {
      await updateOrderStatus(orderId, newStatus as OrderType['status']);
      addToast({
        message: `Статус заявки #${orderId} обновлён`,
        type: 'success',
      });
      // Update local state immediately
      setSelectedOrder(prev => prev ? {
        ...prev,
        status: newStatus as OrderType['status'],
        updated_at: new Date().toISOString()
      } : null);
      // Refetch orders from API
      void mutate();
    } catch (error: any) {
      addToast({
        message: error.message || 'Ошибка при обновлении статуса',
        type: 'error',
      });
    } finally {
      setUpdatingStatus(null);
    }
  };

  const filteredOrders = useMemo(() => {
    let filtered = orderList;

    if (statusFilter !== 'all') {
      filtered = filtered.filter((o: OrderType) => o.status === statusFilter);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((o: OrderType) =>
        String(o.id).includes(query) ||
        o.comment?.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [orderList, statusFilter, searchQuery]);

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { label: string; className: string }> = {
      NEW: { label: 'Новая', className: 'bg-blue-500/10 text-blue-700 dark:text-blue-300' },
      CONFIRMED: { label: 'Подтверждена', className: 'bg-amber-500/10 text-amber-800 dark:text-amber-300' },
      PREPARING: { label: 'Готовится', className: 'bg-accent/10 text-accent' },
      READY: { label: 'Готова', className: 'bg-bg-light text-success' },
      COMPLETED: { label: 'Завершена', className: 'bg-bg-light0/10 text-text-secondary' },
      CANCELLED: { label: 'Отменена', className: 'bg-red-500/10 text-red-700 dark:text-red-300' },
    };
    return configs[status] || configs.NEW;
  };

  const statusOptions = [
    { value: 'all', label: 'Все' },
    { value: 'NEW', label: 'Новая' },
    { value: 'CONFIRMED', label: 'Подтверждена' },
    { value: 'PREPARING', label: 'Готовится' },
    { value: 'READY', label: 'Готова' },
    { value: 'COMPLETED', label: 'Завершена' },
    { value: 'CANCELLED', label: 'Отменена' },
  ];

  return (
    <div className="space-y-6 text-text-primary">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Заявки</h1>
        <p className="text-text-secondary mt-1">Управление заказами клиентов</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Поиск по ID или комментарию..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-surface border border-border rounded-lg px-4 py-3 text-sm text-text-primary cursor-pointer focus:border-border-strong focus:ring-2 focus:ring-border outline-none transition-all"
        >
          {statusOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Orders Table */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-bg-light h-20 rounded-xl animate-pulse border border-border" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-surface rounded-xl p-8 text-center border border-border">
          <p className="text-text-secondary">Не удалось загрузить заявки</p>
        </div>
      ) : filteredOrders.length > 0 ? (
        <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-bg-light">
                  <th className="text-left text-xs font-medium text-text-secondary uppercase tracking-wider px-6 py-3">ID</th>
                  <th className="text-left text-xs font-medium text-text-secondary uppercase tracking-wider px-6 py-3">Дата</th>
                  <th className="text-left text-xs font-medium text-text-secondary uppercase tracking-wider px-6 py-3">Статус</th>
                  <th className="text-left text-xs font-medium text-text-secondary uppercase tracking-wider px-6 py-3">Позиций</th>
                  <th className="text-right text-xs font-medium text-text-secondary uppercase tracking-wider px-6 py-3">Сумма</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order: OrderType) => {
                  const status = getStatusConfig(order.status);
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className="hover:bg-bg-light transition-colors cursor-pointer border-b border-border last:border-b-0"
                    >
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-text-primary">#{order.id}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-text-secondary">
                          {new Date(order.created_at).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-text-secondary">{order.items?.length || 0}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-bold text-text-primary">
                          {formatPrice(parseFloat(order.total_preview))}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-accent text-sm hover:underline">→</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-surface rounded-xl p-12 text-center border border-border">
          <p className="text-text-secondary">Заявок не найдено</p>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          getStatusConfig={getStatusConfig}
          onUpdateStatus={handleUpdateStatus}
        />
      )}
    </div>
  );
}

function OrderDetailModal({
  order,
  onClose,
  getStatusConfig,
  onUpdateStatus,
}: {
  order: OrderType;
  onClose: () => void;
  getStatusConfig: (status: string) => { label: string; className: string };
  onUpdateStatus: (orderId: number, newStatus: OrderType['status'] | string) => void;
}) {
  const [updatingStatus, setUpdatingStatus] = useState<number | null>(null);
  const status = getStatusConfig(order.status);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog" aria-modal="true" aria-label={`Заказ #${order.id}`} className="bg-surface text-text-primary rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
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
            <button aria-label="Закрыть заказ" onClick={onClose} className="p-2 hover:bg-bg-light rounded-lg transition-colors">
              <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center gap-3">
            <span className={`px-4 py-2 rounded-full text-sm font-medium border ${status.className}`}>
              {status.label}
            </span>
            {order.channel && (
              <span className="text-sm text-text-secondary">Канал: {order.channel}</span>
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-text-primary mb-3">Состав заказа</h3>
            <div className="space-y-2">
              {order.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-bg-light rounded-lg border border-border">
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

          <div className="bg-bg-light rounded-xl p-4 border border-border">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-text-primary">Итого:</span>
              <span className="text-xl font-bold text-text-primary">
                {formatPrice(parseFloat(order.total_preview))}
              </span>
            </div>
          </div>

          {order.fulfillment && <div className="rounded-xl border border-border p-4 text-text-primary"><p>{order.fulfillment === 'delivery' ? 'Доставка' : 'Самовывоз'}</p>{order.fulfillment === 'delivery' && <><p>{order.delivery_address}</p><p>Стоимость доставки: {formatPrice(Number(order.delivery_fee || 0))}</p></>}</div>}
          {order.comment && (
            <div>
              <h3 className="text-base font-bold text-text-primary mb-2">Комментарий</h3>
              <p className="text-sm text-text-secondary bg-bg-light p-4 rounded-lg border border-border">
                {order.comment}
              </p>
            </div>
          )}

          {/* Status Update */}
          <div className="space-y-3 border-t border-border pt-6">
            <h3 className="text-base font-bold text-text-primary">Обновить статус</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { value: 'NEW', label: 'Новая' },
                { value: 'CONFIRMED', label: 'Подтверждена' },
                { value: 'PREPARING', label: 'Готовится' },
                { value: 'READY', label: 'Готова' },
                { value: 'COMPLETED', label: 'Завершена' },
                { value: 'CANCELLED', label: 'Отменена' },
              ].map((status) => (
                <button
                  key={status.value}
                  onClick={() => onUpdateStatus(order.id, status.value)}
                  disabled={updatingStatus === order.id}
                  className={`px-4 py-3 rounded-lg text-sm font-medium transition-all border-2 ${
                    order.status === status.value
                      ? 'border-accent bg-accent text-text-inverse'
                      : 'border-border hover:border-border-strong text-text-primary bg-surface'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {updatingStatus === order.id ? '...' : status.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-6 border-t border-border">
            <button onClick={onClose} className="flex-1 px-6 py-3 rounded-lg font-semibold text-text-primary hover:bg-bg-light transition-colors cursor-pointer border border-border bg-surface">
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
