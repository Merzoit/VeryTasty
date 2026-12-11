'use client';

import { useEffect, useState } from 'react';
import { DeliverySettings, getDeliverySettings, saveDeliverySettings } from '@/lib/delivery';
import { formatPrice } from '@/lib/utils';

export default function DeliveryPage() {
  const [settings, setSettings] = useState<DeliverySettings | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const load = () => getDeliverySettings().then(setSettings).catch(() => setMessage('Не удалось загрузить настройки.'));
  useEffect(() => { load(); }, []);
  if (!settings) return <div className="p-6">{message || 'Загрузка…'}<button className="ml-4 underline" onClick={load}>Повторить</button></div>;
  const input = 'mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-text-primary';
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8 text-text-primary">
      <h1 className="text-2xl font-bold">Доставка</h1>
      <form className="space-y-6 rounded-2xl border border-border bg-surface p-5" onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setMessage('');
        try {
          setSettings(await saveDeliverySettings(settings));
          setMessage('Настройки сохранены.');
        } catch (error) {
          setMessage(error instanceof Error ? error.message : 'Ошибка сохранения.');
        } finally { setSaving(false); }
      }}>
        <label className="block">Стоимость доставки по умолчанию, ₽
          <input required type="number" min="0" max="99999999" step="0.01" value={settings.base_fee} className={input} onChange={(e) => setSettings({ ...settings, base_fee: e.target.value })} />
        </label>
        <label className="block">Бесплатная доставка от, ₽
          <input type="number" min="0" max="99999999" step="0.01" placeholder="Без порога" value={settings.free_from ?? ''} className={input} onChange={(e) => setSettings({ ...settings, free_from: e.target.value === '' ? null : e.target.value })} />
        </label>
        <p className="text-sm text-text-secondary">Диапазон включает нижнюю границу и заканчивается перед следующей. Порог бесплатной доставки имеет приоритет. Сумма заказа учитывается после акций, до списания бонусов.</p>
        <fieldset className="space-y-3">
          <legend className="mb-3 font-semibold">Тарифы по сумме заказа</legend>
          {settings.tiers.map((tier, index) => (
            <div key={index} className="rounded-xl border border-border p-3">
              <div className="grid grid-cols-2 gap-3">
                <label>Сумма от, ₽<input required type="number" min="0" max="99999999" step="0.01" className={input} value={tier.from_amount} onChange={(e) => setSettings({ ...settings, tiers: settings.tiers.map((t, i) => i === index ? { ...t, from_amount: e.target.value } : t) })} /></label>
                <label>Доставка, ₽<input required type="number" min="0" max="99999999" step="0.01" className={input} value={tier.fee} onChange={(e) => setSettings({ ...settings, tiers: settings.tiers.map((t, i) => i === index ? { ...t, fee: e.target.value } : t) })} /></label>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                <span>До {settings.tiers[index + 1] ? formatPrice(Number(settings.tiers[index + 1].from_amount)) : settings.free_from !== null ? formatPrice(Number(settings.free_from)) : 'любой суммы'}</span>
                <button type="button" className="text-error underline" onClick={() => setSettings({ ...settings, tiers: settings.tiers.filter((_, i) => i !== index) })}>Удалить</button>
              </div>
            </div>
          ))}
          <button type="button" className="underline" onClick={() => setSettings({ ...settings, tiers: [...settings.tiers, { from_amount: '', fee: '' }] })}>Добавить диапазон</button>
        </fieldset>
        <p className="text-sm text-text-secondary">Если диапазонов нет, действует стоимость по умолчанию до порога бесплатной доставки.</p>
        <button disabled={saving} className="rounded-xl bg-accent px-5 py-3 font-semibold text-text-inverse disabled:opacity-50">{saving ? 'Сохранение…' : 'Сохранить'}</button>
        {message && <p role="status">{message}</p>}
      </form>
    </div>
  );
}
