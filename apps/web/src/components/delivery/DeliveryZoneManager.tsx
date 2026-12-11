'use client';

import { useEffect, useState } from 'react';
import { DeliveryZone, getDeliveryZones, saveDeliveryZone } from '@/lib/delivery';
import { formatPrice } from '@/lib/utils';

type ZoneForm = Omit<DeliveryZone, 'id'>;
const emptyZone: ZoneForm = { name: '', kind: 'locality', fee: '', is_active: false, tiers: [], free_from: null };
const input = 'mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-text-primary';

function ZoneEditor({ zone, onSaved }: { zone?: DeliveryZone; onSaved: (zone: DeliveryZone) => void }) {
  const [form, setForm] = useState<ZoneForm>(zone || emptyZone);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <form className="space-y-4 rounded-2xl border border-border bg-surface p-5" onSubmit={async (event) => {
      event.preventDefault(); setSaving(true); setMessage('');
      try {
        const saved = await saveDeliveryZone(form, zone?.id);
        onSaved(saved); setForm(zone ? saved : emptyZone); setMessage('Сохранено.');
      } catch (error) { setMessage(error instanceof Error ? error.message : 'Не удалось сохранить зону.'); }
      finally { setSaving(false); }
    }}>
      <fieldset disabled={saving} className="space-y-4">
        <legend className="mb-3 text-lg font-semibold">{zone ? zone.name : 'Новая зона'}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>Тип зоны<select className={input} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ZoneForm['kind'] })}>
            <option value="locality">Город / населённый пункт</option><option value="district">Район Москвы</option>
          </select></label>
          <label>Название<input required maxLength={120} className={input} placeholder={form.kind === 'locality' ? 'Например, Химки' : 'Например, Ховрино'} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          {form.tiers.length === 0 && <label>Фиксированная стоимость доставки, ₽<input required type="number" min="0" max="99999999" step="0.01" className={input} value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></label>}
          <label className="flex items-center gap-3 self-center"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Доставка в эту зону активна</label>
        </div>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-semibold">Тарифы по сумме корзины</legend>
          <p className="text-sm text-text-secondary">Сумма после акций, до списания бонусов. Нижняя граница включена, верхняя — не включена: при 1000 ₽ действует диапазон «от 1000». Последний диапазон — без верхней границы, если не задан порог бесплатной доставки.</p>
          {form.tiers.map((tier, index) => <div key={index} className="rounded-xl border border-border p-3">
            <div className="grid grid-cols-2 gap-3">
              <label>Сумма от, ₽<input required type="number" min="0" max="99999999" step="0.01" className={input} value={tier.from_amount} onChange={(e) => setForm({ ...form, tiers: form.tiers.map((t, i) => i === index ? { ...t, from_amount: e.target.value } : t) })} /></label>
              <label>Доставка, ₽<input required type="number" min="0" max="99999999" step="0.01" className={input} value={tier.fee} onChange={(e) => setForm({ ...form, tiers: form.tiers.map((t, i) => i === index ? { ...t, fee: e.target.value } : t) })} /></label>
            </div>
            <div className="mt-3 flex justify-between gap-3 text-sm text-text-secondary"><span>До {form.tiers[index + 1] ? formatPrice(Number(form.tiers[index + 1].from_amount)) : form.free_from !== null ? formatPrice(Number(form.free_from)) : 'любой суммы'}</span><button type="button" className="text-error underline" onClick={() => setForm({ ...form, tiers: form.tiers.filter((_, i) => i !== index) })}>Удалить диапазон</button></div>
          </div>)}
          <button type="button" className="text-accent underline" disabled={form.tiers.length >= 30} onClick={() => setForm({ ...form, fee: form.fee || '0', tiers: [...form.tiers, { from_amount: form.tiers.length ? '' : '0', fee: '' }] })}>Добавить диапазон</button>
          <label className="block">Бесплатная доставка от, ₽<input type="number" min="0" max="99999999" step="0.01" placeholder="Без порога" className={input} value={form.free_from ?? ''} onChange={(e) => setForm({ ...form, free_from: e.target.value === '' ? null : e.target.value })} /></label>
        </fieldset>
        <p className="text-sm text-text-secondary">{form.is_active ? 'Зона доступна для оформления доставки.' : 'Зона выключена: оформить доставку сюда нельзя.'} Нулевая стоимость означает бесплатную доставку.</p>
        <button className="rounded-xl bg-accent px-5 py-3 font-semibold text-text-inverse disabled:opacity-50" disabled={saving}>{saving ? 'Сохранение…' : zone ? 'Сохранить зону' : 'Добавить зону'}</button>
      </fieldset>
      {message && <p role="status">{message}</p>}
    </form>
  );
}

export default function DeliveryZoneManager() {
  const [zones, setZones] = useState<DeliveryZone[] | null>(null);
  const [error, setError] = useState('');
  const load = () => { setError(''); getDeliveryZones(true).then(setZones).catch(() => setError('Не удалось загрузить зоны.')); };
  useEffect(() => { load(); }, []);
  const saved = (zone: DeliveryZone) => setZones((current) => [...(current || []).filter((item) => item.id !== zone.id), zone].sort((a, b) => a.name.localeCompare(b.name, 'ru')));
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 text-text-primary sm:p-8">
      <h1 className="text-2xl font-bold">Зоны доставки</h1>
      <p className="text-text-secondary">Для каждой зоны задайте фиксированную стоимость или диапазоны по сумме корзины. Тарифы и порог бесплатной доставки независимы для каждой зоны. Отсутствующие и выключенные зоны недоступны.</p>
      <p className="text-sm text-text-secondary">Для Москвы добавляйте отдельные районы, например «Ховрино», для области — населённые пункты, например «Химки». Название указывайте без слов «город» и «район», как в адресных подсказках DaData. Автоматически активных зон не создаётся.</p>
      {error ? <p role="alert">{error} <button type="button" className="underline" onClick={load}>Повторить</button></p> : zones === null ? <p role="status">Загрузка…</p> : <>
        <ZoneEditor onSaved={saved} />
        {zones.length === 0 && <p>Пока нет зон — доставка недоступна. Самовывоз продолжает работать.</p>}
        {zones.map((zone) => <ZoneEditor key={zone.id} zone={zone} onSaved={saved} />)}
      </>}
    </div>
  );
}
