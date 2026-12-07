'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { getUserProfile, updateUserProfile } from '@/lib/api-client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/stores/toast-store';
import { User } from '@/lib/types';

export default function ProfilePage() {
  const { user } = useAuth();
  const { add: addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');

  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user?.id]);

  const loadProfile = async () => {
    try {
      const data = await getUserProfile();
      setProfile(data);
      setName(data.name || '');
      setBirthDate(data.birth_date || '');
    } catch (error) {
      addToast({ message: 'Ошибка загрузки профиля', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateUserProfile({
        name,
        birth_date: birthDate || null,
      });
      setProfile(updated);
      setBirthDate(updated.birth_date || '');
      addToast({ message: 'Профиль обновлён', type: 'success' });
    } catch (error) {
      addToast({ message: 'Ошибка сохранения', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-body text-text-secondary">Войдите в аккаунт</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-body text-text-secondary">Загрузка...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="space-y-2">
        <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">Аккаунт</p>
        <h1 className="text-h1 font-bold text-text-primary">
          Личный профиль
        </h1>
      </div>

      <div className="space-y-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div>
          <label className="block text-small font-semibold text-text-secondary mb-2">
            Телефон
          </label>
          <p className="text-body text-text-primary">{profile?.phone}</p>
        </div>

        <div>
          <label className="block text-small font-semibold text-text-secondary mb-2">
            Имя
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ваше имя"
          />
        </div>

        <div>
          <label className="block text-small font-semibold text-text-secondary mb-2">
            Дата рождения
          </label>
          <Input
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-small font-semibold text-text-secondary mb-2">
            Дата регистрации
          </label>
          <p className="text-body text-text-primary">
            {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('ru-RU') : '-'}
          </p>
        </div>

        <Button
          onClick={handleSave}
          disabled={saving}
          size="lg"
          className="w-full"
        >
          {saving ? 'Сохранение...' : 'Сохранить'}
        </Button>
      </div>
    </div>
  );
}
