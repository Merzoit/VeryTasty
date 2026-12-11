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
      NEW: { label: 'Новая', className: 'bg-blue-500/10 text-blue-600' },
      CONFIRMED: { label: 'Подтверждена', className: 'bg-amber-500/10 text-amber-600' },
      PREPARING: { label: 'Готовится', className: 'bg-accent/10 text-accent' },
      READY: { label: 'Готова', className: 'bg-bg-light text-success' },
      COMPLETED: { label: 'Завершена', className: 'bg-gray-500/10 text-gray-600' },
      CANCELLED: { label: 'Отменена', className: 'bg-red-500/10 text-red-600' },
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
    <div className="space-y-6">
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
          className="bg-white border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 cursor-pointer focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none transition-all"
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
            <div key={i} className="bg-gray-50 h-20 rounded-xl animate-pulse border border-gray-200" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl p-8 text-center border border-gray-200">
          <p className="text-gray-600">Не удалось загрузить заявки</p>
        </div>
      ) : filteredOrders.length > 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">ID</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">Дата</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">Статус</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">Позиций</th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider px-6 py-3">Сумма</th>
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
                      className="hover:bg-gray-50 transition-colors cursor-pointer border-b border-gray-100 last:border-b-0"
                    >
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-900">#{order.id}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-600">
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
                        <span className="text-sm text-gray-600">{order.items?.length || 0}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-bold text-gray-900">
                          {formatPrice(parseFloat(order.total_preview))}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-[#1A1A1A] text-sm hover:underline">→</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl p-12 text-center border border-gray-200">
          <p className="text-gray-600">Заявок не найдено</p>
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
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Заказ #{order.id}</h2>
              <p className="text-sm text-gray-500 mt-1">
                {new Date(order.created_at).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
              <span className="text-sm text-gray-500">Канал: {order.channel}</span>
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-gray-900 mb-3">Состав заказа</h3>
            <div className="space-y-2">
              {order.items?.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.name_snapshot}</p>
                    <p className="text-xs text-gray-500">{item.qty} шт × {formatPrice(parseFloat(item.price_snapshot))}</p>
                  </div>
                  <p className="text-sm font-bold text-gray-900">
                    {formatPrice(parseFloat(item.price_snapshot) * item.qty)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-gray-900">Итого:</span>
              <span className="text-xl font-bold text-gray-900">
                {formatPrice(parseFloat(order.total_preview))}
              </span>
            </div>
            {order.payment_method === 'online' && (
              <p className="mt-2 text-sm text-gray-700">
                ЮKassa · {order.payment_status === 'succeeded'
                  ? 'Оплачено'
                  : order.payment_status === 'canceled' ? 'Платёж отменён' : 'Ожидает оплаты'}
              </p>
            )}
          </div>

          {order.fulfillment && (
            <div className="rounded-xl border border-border p-4 text-text-primary">
              <p>{order.fulfillment === 'delivery' ? 'Доставка' : 'Самовывоз'}</p>
              {order.fulfillment === 'delivery' && <><p>{order.delivery_address}</p><p>Стоимость доставки: {formatPrice(Number(order.delivery_fee || 0))}</p></>}
            </div>
          )}
          {order.comment && (
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">Комментарий</h3>
              <p className="text-sm text-gray-600 bg-gray-50 p-4 rounded-lg border border-gray-200">
                {order.comment}
              </p>
            </div>
          )}

          {/* Status Update */}
          <div className="space-y-3 border-t border-gray-200 pt-6">
            <h3 className="text-base font-bold text-gray-900">Обновить статус</h3>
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
                      ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white'
                      : 'border-gray-300 hover:border-gray-400 text-gray-700 bg-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {updatingStatus === order.id ? '...' : status.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-6 border-t border-gray-200">
            <button onClick={onClose} className="flex-1 px-6 py-3 rounded-lg font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer border border-gray-300 bg-white">
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
