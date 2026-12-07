'use client';

import { useLoyaltyBalance, useLoyaltyHistory } from '@/hooks/use-api';
import { formatPrice } from '@/lib/utils';

export default function AdminLoyaltyPage() {
  const { data: loyalty } = useLoyaltyBalance();
  const { data: history } = useLoyaltyHistory();

  const historyList = Array.isArray(history) ? history : [];

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      earn: 'Начисление',
      spend: 'Списание',
      bonus: 'Бонус',
      refund: 'Возврат',
    };
    return labels[type] || type;
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      earn: 'text-success',
      spend: 'text-error',
      bonus: 'text-accent',
      refund: 'text-warning',
    };
    return colors[type] || 'text-text-primary';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Программа лояльности</h1>
        <p className="text-text-secondary mt-1">Управление бонусной системой</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface rounded-xl p-5 border border-border">
          <p className="text-sm text-text-secondary mb-2">Баланс</p>
          <p className="text-2xl font-bold text-accent">{formatPrice(parseFloat(loyalty?.balance_cached || '0'))}</p>
          <p className="text-xs text-text-muted mt-1">бонусов</p>
        </div>
        <div className="bg-surface rounded-xl p-5 border border-border">
          <p className="text-sm text-text-secondary mb-2">Всего операций</p>
          <p className="text-2xl font-bold text-text-primary">{historyList.length}</p>
        </div>
        <div className="bg-surface rounded-xl p-5 border border-border">
          <p className="text-sm text-text-secondary mb-2">Статус</p>
          <p className="text-xl font-bold text-text-primary">{loyalty?.status || 'Активен'}</p>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-text-primary mb-4">История операций</h2>
        {historyList.length > 0 ? (
          <div className="bg-surface rounded-xl border border-border overflow-hidden">
            <div className="divide-y divide-border">
              {historyList.map((tx: any) => (
                <div key={tx.id} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center">
                      <span className={`text-sm font-bold ${getTypeColor(tx.type)}`}>
                        {tx.type === 'earn' ? '+' : tx.type === 'spend' ? '-' : '•'}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-text-primary">{getTypeLabel(tx.type)}</p>
                      <p className="text-xs text-text-secondary">
                        {new Date(tx.created_at).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-bold ${tx.type === 'earn' || tx.type === 'bonus' ? 'text-success' : 'text-error'}`}>
                      {tx.type === 'earn' || tx.type === 'bonus' ? '+' : '-'}{tx.amount}
                    </p>
                    {tx.comment && <p className="text-xs text-text-muted mt-1">{tx.comment}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-surface rounded-xl p-12 text-center border border-border">
            <p className="text-text-secondary">Операций не найдено</p>
          </div>
        )}
      </div>
    </div>
  );
}
