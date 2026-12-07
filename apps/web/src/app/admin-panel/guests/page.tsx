'use client';

import { useAuth } from '@/hooks/use-auth';

export default function AdminGuestsPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Гости</h1>
        <p className="text-text-secondary mt-1">Управление пользователями</p>
      </div>

      {user ? (
        <div className="bg-surface rounded-xl border border-border p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center text-accent font-bold text-xl">
              {user.name?.[0] || user.phone?.[user.phone.length - 1] || 'U'}
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-text-primary">{user.name || 'Пользователь'}</h2>
              <p className="text-sm text-text-secondary">{user.phone}</p>
              <div className="flex gap-4 mt-2">
                <span className="text-xs text-text-muted">Статус: {user.status}</span>
                <span className="text-xs text-text-muted">
                  Регистрация: {new Date(user.created_at).toLocaleDateString('ru-RU')}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-surface rounded-xl p-12 text-center border border-border">
          <p className="text-text-secondary">Не удалось загрузить данные</p>
        </div>
      )}

      <div className="bg-surface rounded-xl p-8 text-center border border-border">
        <p className="text-text-secondary">Раздел в разработке</p>
      </div>
    </div>
  );
}
