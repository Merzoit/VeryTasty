'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSWRConfig } from 'swr';
import { useAdminPromotions } from '@/hooks/use-api';
import { useToast } from '@/stores/toast-store';
import {
  createPromotion,
  deletePromotion,
  updatePromotion,
  uploadFile,
} from '@/lib/api-client';
import type { Promotion } from '@/lib/types';

type EditorMode = 'create' | 'edit';
type StatusFilter = 'all' | 'active' | 'draft' | 'ended';

function toDateTimeLocal(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDiscount(promo: Promotion) {
  if (promo.promotion_type === 'advert') return 'Рекламная';
  if (promo.promotion_type === 'fixed') {
    return `${promo.discount_value} ₽`;
  }
  if (promo.promotion_type === 'code') {
    return `Промокод · ${promo.discount_value}`;
  }
  return `${promo.discount_value}%`;
}

function formatPeriod(start: string | null, end: string | null) {
  if (!start || !end) return '';
  const startDate = new Date(start).toLocaleDateString('ru-RU');
  const endDate = new Date(end).toLocaleDateString('ru-RU');
  return `${startDate} — ${endDate}`;
}

export default function AdminPromoPage() {
  const { data, isLoading } = useAdminPromotions();
  const { add: addToast } = useToast();
  const { mutate } = useSWRConfig();
  const promotions = Array.isArray(data) ? data : [];

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<EditorMode>('create');
  const [editingItem, setEditingItem] = useState<Promotion | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Promotion | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refreshPromos = async () => {
    await Promise.all([
      mutate('/admin/promotions'),
      mutate('/promotions'),
    ]);
  };

  const filtered = useMemo(() => {
    return promotions.filter((promo) => {
      if (statusFilter !== 'all' && promo.status !== statusFilter) return false;
      if (searchQuery.trim() && !promo.title.toLowerCase().includes(searchQuery.toLowerCase().trim())) {
        return false;
      }
      return true;
    });
  }, [promotions, statusFilter, searchQuery]);

  const stats = {
    total: promotions.length,
    active: promotions.filter((p) => p.status === 'active').length,
    draft: promotions.filter((p) => p.status === 'draft').length,
    ended: promotions.filter((p) => p.status === 'ended').length,
  };

  const openCreate = () => {
    setEditingItem(null);
    setEditorMode('create');
    setEditorOpen(true);
  };

  const openEdit = (promo: Promotion) => {
    setEditingItem(promo);
    setEditorMode('edit');
    setEditorOpen(true);
  };

  const handleToggleStatus = async (promo: Promotion) => {
    const nextStatus = promo.status === 'active' ? 'draft' : 'active';
    try {
      await mutate(
        '/admin/promotions',
        promotions.map((current) => (
          current.id === promo.id ? { ...current, status: nextStatus } : current
        )),
        { revalidate: false }
      );
      if (nextStatus === 'draft' && statusFilter === 'active') {
        setStatusFilter('draft');
      }
      await updatePromotion(promo.id, { status: nextStatus });
      addToast({
        message: nextStatus === 'active' ? 'Акция опубликована' : 'Акция снята с публикации',
        type: 'success',
      });
      await refreshPromos();
    } catch (error: unknown) {
      await refreshPromos();
      addToast({ message: error instanceof Error ? error.message : 'Не удалось обновить статус', type: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deletePromotion(pendingDelete.id);
      addToast({ message: `«${pendingDelete.title}» удалена`, type: 'success' });
      if (editingItem?.id === pendingDelete.id) {
        setEditorOpen(false);
        setEditingItem(null);
      }
      setPendingDelete(null);
      await refreshPromos();
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Ошибка при удалении', type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Акции</h1>
          <p className="mt-1 text-text-secondary">Создавайте, редактируйте и публикуйте предложения</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center rounded-xl bg-text-primary px-5 py-3 text-sm font-semibold text-text-inverse hover:opacity-90"
        >
          Новая акция
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Всего" value={stats.total} active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
        <StatCard label="Активные" value={stats.active} tone="success" active={statusFilter === 'active'} onClick={() => setStatusFilter('active')} />
        <StatCard label="Черновики" value={stats.draft} active={statusFilter === 'draft'} onClick={() => setStatusFilter('draft')} />
        <StatCard label="Завершённые" value={stats.ended} tone="warning" active={statusFilter === 'ended'} onClick={() => setStatusFilter('ended')} />
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Найти акцию по названию"
            className="flex-1 rounded-xl border border-border bg-bg-light px-4 py-3 text-sm outline-none focus:border-text-primary"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="rounded-xl border border-border bg-bg-light px-4 py-3 text-sm outline-none"
          >
            <option value="all">Все статусы</option>
            <option value="active">Активные</option>
            <option value="draft">Черновики</option>
            <option value="ended">Завершённые</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton h-80 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold text-text-primary">Акций не найдено</p>
          <p className="mt-1 text-sm text-text-secondary">Создайте первую акцию или смените фильтр</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((promo) => (
            <article
              key={promo.id}
              className={`overflow-hidden rounded-2xl border bg-surface shadow-sm ${
                promo.status === 'draft' ? 'border-border' : promo.status === 'ended' ? 'border-amber-300' : 'border-border-strong'
              }`}
            >
              <div className="relative aspect-[4/3] bg-bg-light">
                {promo.image_url ? (
                  <img src={promo.image_url} alt={promo.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-text-secondary">Нет фото</div>
                )}
                <div className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
                  {promo.status === 'active' ? 'Активна' : promo.status === 'ended' ? 'Завершена' : 'Черновик'}
                </div>
              </div>
              <div className="space-y-4 p-4">
                <div>
                  <h3 className="text-lg font-bold text-text-primary">{promo.title}</h3>
                  <p className="mt-1 text-sm text-text-secondary">{[formatDiscount(promo), formatPeriod(promo.start_at, promo.end_at)].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    onClick={() => void handleToggleStatus(promo)}
                    className={`rounded-xl px-3 py-3 text-sm font-semibold ${
                      promo.status === 'active'
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-accent text-text-inverse hover:bg-accent-hover'
                    }`}
                  >
                    {promo.status === 'active' ? 'Снять с публикации' : 'Опубликовать'}
                  </button>
                  <button
                    onClick={() => openEdit(promo)}
                    className="rounded-xl bg-text-primary px-3 py-3 text-sm font-semibold text-text-inverse hover:opacity-90"
                  >
                    Редактировать
                  </button>
                  <button
                    onClick={() => setPendingDelete(promo)}
                    className="rounded-xl bg-red-50 px-3 py-3 text-sm font-semibold text-red-700 hover:bg-red-100"
                  >
                    Удалить
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editorOpen && (
        <PromoEditor
          mode={editorMode}
          item={editingItem}
          onClose={() => setEditorOpen(false)}
          onSaved={async () => {
            await refreshPromos();
            setEditorOpen(false);
          }}
          onDelete={editingItem ? () => setPendingDelete(editingItem) : undefined}
        />
      )}

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-text-primary">Удалить акцию?</h2>
            <p className="mt-2 text-sm text-text-secondary">
              «{pendingDelete.title}» исчезнет с сайта. Это действие нельзя отменить.
            </p>
            <div className="mt-6 flex gap-3">
              <button onClick={() => void handleDelete()} disabled={deleting} className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                {deleting ? 'Удаление...' : 'Удалить'}
              </button>
              <button onClick={() => setPendingDelete(null)} disabled={deleting} className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold">
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PromoEditor({
  mode,
  item,
  onClose,
  onSaved,
  onDelete,
}: {
  mode: EditorMode;
  item: Promotion | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onDelete?: () => void;
}) {
  const { add: addToast } = useToast();
  const [title, setTitle] = useState(item?.title || '');
  const [description, setDescription] = useState(item?.description || '');
  const [promotionType, setPromotionType] = useState(item?.promotion_type || 'percent');
  const [discountValue, setDiscountValue] = useState(item ? String(item.discount_value) : '');
  const [startDate, setStartDate] = useState(toDateTimeLocal(item?.start_at));
  const [endDate, setEndDate] = useState(toDateTimeLocal(item?.end_at));
  const [audienceType, setAudienceType] = useState(item?.audience_type || 'all');
  const [status, setStatus] = useState(item?.status || 'active');
  const [imageUrl, setImageUrl] = useState(item?.image_url || '');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast({ message: 'Выберите файл изображения', type: 'error' });
      return;
    }
    setIsUploading(true);
    try {
      const { url } = await uploadFile(file, 'promotion');
      setImageUrl(url);
      addToast({ message: 'Изображение загружено', type: 'success' });
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Ошибка загрузки изображения', type: 'error' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || (promotionType !== 'advert' && (!discountValue || !startDate || !endDate))) {
      addToast({ message: promotionType === 'advert' ? 'Укажите название акции' : 'Заполните название, скидку и даты', type: 'error' });
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      promotion_type: promotionType,
      discount_value: promotionType === 'advert' ? null : discountValue,
      start_at: promotionType === 'advert' ? null : startDate,
      end_at: promotionType === 'advert' ? null : endDate,
      audience_type: audienceType,
      image_url: imageUrl,
      status,
    };

    setIsSaving(true);
    try {
      if (mode === 'edit' && item) {
        await updatePromotion(item.id, payload);
        addToast({ message: 'Акция обновлена', type: 'success' });
      } else {
        await createPromotion(payload);
        addToast({ message: 'Акция создана', type: 'success' });
      }
      await onSaved();
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Не удалось сохранить акцию', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside className="flex h-full w-full max-w-xl flex-col bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">{mode === 'edit' ? 'Редактирование' : 'Новая акция'}</h2>
            <p className="text-sm text-text-secondary">{mode === 'edit' ? item?.title : 'Заполните карточку и опубликуйте'}</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 hover:bg-bg-light" aria-label="Закрыть">×</button>
        </div>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
            <Field label="Название" required>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} required />
            </Field>
            <Field label="Описание">
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={`${fieldClass} resize-none`} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Тип акции">
                <select value={promotionType} onChange={(e) => setPromotionType(e.target.value as Promotion['promotion_type'])} className={fieldClass}>
                  <option value="percent">Процент</option>
                  <option value="fixed">Фиксированная сумма</option>
                  <option value="code">Промокод</option>
                  <option value="advert">Рекламная</option>
                </select>
              </Field>
              {promotionType !== 'advert' && <Field label="Значение" required>
                <input value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className={fieldClass} placeholder={promotionType === 'fixed' ? '100' : '10'} required />
              </Field>}
            </div>
            {promotionType !== 'advert' && <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Начало" required>
                <input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={fieldClass} required />
              </Field>
              <Field label="Окончание" required>
                <input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={fieldClass} required />
              </Field>
            </div>
            </>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Аудитория">
                <select value={audienceType} onChange={(e) => setAudienceType(e.target.value as Promotion['audience_type'])} className={fieldClass}>
                  <option value="all">Всем гостям</option>
                  <option value="new">Новым гостям</option>
                  <option value="guest">Зарегистрированным</option>
                </select>
              </Field>
              <Field label="Статус">
                <select value={status} onChange={(e) => setStatus(e.target.value as Promotion['status'])} className={fieldClass}>
                  <option value="active">Активна</option>
                  <option value="draft">Черновик</option>
                  <option value="ended">Завершена</option>
                </select>
              </Field>
            </div>
            <Field label="Фото">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border px-4 py-8 text-center hover:border-text-primary">
                <p className="text-sm font-medium">{isUploading ? 'Загрузка...' : 'Нажмите, чтобы загрузить'}</p>
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
              </label>
              {imageUrl && (
                <div className="relative mt-3 overflow-hidden rounded-2xl border border-border">
                  <img src={imageUrl} alt="Превью" className="h-40 w-full object-cover" />
                  <button type="button" onClick={() => setImageUrl('')} className="absolute right-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs text-white">
                    Убрать
                  </button>
                </div>
              )}
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className={`${fieldClass} mt-3`} placeholder="Или вставьте ссылку на фото" />
            </Field>
          </div>
          <div className="flex gap-3 border-t border-border px-6 py-4">
            <button type="submit" disabled={isSaving} className="flex-1 rounded-xl bg-text-primary px-4 py-3 text-sm font-semibold text-text-inverse disabled:opacity-60">
              {isSaving ? 'Сохранение...' : mode === 'edit' ? 'Сохранить изменения' : 'Создать акцию'}
            </button>
            {mode === 'edit' && onDelete && (
              <button type="button" onClick={onDelete} className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600">
                Удалить
              </button>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
}

const fieldClass = 'w-full rounded-xl border border-border bg-bg-light px-4 py-3 text-sm text-text-primary outline-none focus:border-text-primary';

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-text-primary">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function StatCard({
  label,
  value,
  tone,
  active,
  onClick,
}: {
  label: string;
  value: number;
  tone?: 'success' | 'warning';
  active?: boolean;
  onClick?: () => void;
}) {
  const valueClass = tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-amber-600' : 'text-text-primary';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left shadow-sm ${
        active ? 'border-text-primary bg-bg-light' : 'border-border bg-surface hover:bg-bg-light/70'
      }`}
    >
      <p className="text-xs text-text-secondary">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${valueClass}`}>{value}</p>
    </button>
  );
}
