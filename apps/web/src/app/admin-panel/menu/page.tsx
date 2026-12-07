'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSWRConfig } from 'swr';
import { useAdminCategories, useAdminMenuItems } from '@/hooks/use-api';
import { useToast } from '@/stores/toast-store';
import { formatPrice } from '@/lib/utils';
import {
  createCategory,
  createMenuItem,
  deleteCategory,
  deleteMenuItem,
  updateMenuItem,
  uploadFile,
} from '@/lib/api-client';
import type { Category, MenuItem } from '@/lib/types';

type EditorMode = 'create' | 'edit';

export default function AdminMenuPage() {
  const { data: categoriesData, isLoading: categoriesLoading } = useAdminCategories();
  const { data: itemsData, isLoading: itemsLoading } = useAdminMenuItems();
  const { add: addToast } = useToast();
  const { mutate } = useSWRConfig();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden' | 'stop'>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<EditorMode>('create');
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MenuItem | null>(null);
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  const categories = Array.isArray(categoriesData) ? categoriesData : [];
  const items = Array.isArray(itemsData) ? itemsData : [];

  const refreshMenu = async () => {
    await Promise.all([
      mutate('/admin/menu/items'),
      mutate('/admin/menu/categories'),
      mutate('/menu/items'),
      mutate('/menu/categories'),
    ]);
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeCategory !== 'all' && !item.categories.some((c) => c.slug === activeCategory)) {
        return false;
      }
      if (statusFilter === 'active' && !(item.is_active && !item.stop_list)) {
        return false;
      }
      if (statusFilter === 'hidden' && item.is_active) {
        return false;
      }
      if (statusFilter === 'stop' && !item.stop_list) {
        return false;
      }
      if (searchQuery.trim() && !item.name.toLowerCase().includes(searchQuery.toLowerCase().trim())) {
        return false;
      }
      return true;
    });
  }, [items, activeCategory, statusFilter, searchQuery]);

  const stats = {
    total: items.length,
    active: items.filter((i) => i.is_active && !i.stop_list).length,
    stop: items.filter((i) => i.stop_list).length,
    hidden: items.filter((i) => !i.is_active).length,
  };

  const openCreate = () => {
    setEditingItem(null);
    setEditorMode('create');
    setEditorOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditingItem(item);
    setEditorMode('edit');
    setEditorOpen(true);
  };

  const handleToggleStopList = async (item: MenuItem) => {
    const nextStopList = !item.stop_list;
    try {
      await mutate(
        '/admin/menu/items',
        items.map((current) => (
          current.id === item.id ? { ...current, stop_list: nextStopList } : current
        )),
        { revalidate: false }
      );
      if (nextStopList && statusFilter === 'active') {
        setStatusFilter('stop');
      }
      await updateMenuItem(item.id, { stop_list: nextStopList });
      addToast({
        message: nextStopList ? 'Блюдо в стоп-листе, оно остаётся в этом списке' : 'Блюдо снова в продаже',
        type: 'success',
      });
      await refreshMenu();
    } catch (error: unknown) {
      await refreshMenu();
      addToast({ message: error instanceof Error ? error.message : 'Не удалось обновить статус', type: 'error' });
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    setSavingCategory(true);
    try {
      await createCategory({ name: newCategoryName.trim() });
      setNewCategoryName('');
      addToast({ message: 'Категория создана', type: 'success' });
      await refreshMenu();
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Не удалось создать категорию', type: 'error' });
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!pendingDeleteCategory) return;
    setDeleting(true);
    try {
      await deleteCategory(pendingDeleteCategory.id);
      if (activeCategory === pendingDeleteCategory.slug) {
        setActiveCategory('all');
      }
      addToast({ message: `Категория «${pendingDeleteCategory.name}» удалена`, type: 'success' });
      setPendingDeleteCategory(null);
      await refreshMenu();
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Не удалось удалить категорию', type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteMenuItem(pendingDelete.id);
      addToast({ message: `«${pendingDelete.name}» удалено`, type: 'success' });
      if (editingItem?.id === pendingDelete.id) {
        setEditorOpen(false);
        setEditingItem(null);
      }
      setPendingDelete(null);
      await refreshMenu();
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
          <h1 className="text-2xl font-bold text-text-primary">Меню</h1>
          <p className="mt-1 text-text-secondary">Создавайте, редактируйте и снимайте блюда с продажи</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-text-primary px-5 py-3 text-sm font-semibold text-text-inverse transition-colors hover:opacity-90"
        >
          <PlusIcon />
          Новое блюдо
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Всего" value={stats.total} active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
        <StatCard label="В продаже" value={stats.active} tone="success" active={statusFilter === 'active'} onClick={() => setStatusFilter('active')} />
        <StatCard label="Стоп-лист" value={stats.stop} tone="warning" active={statusFilter === 'stop'} onClick={() => setStatusFilter('stop')} />
        <StatCard label="Скрыто" value={stats.hidden} active={statusFilter === 'hidden'} onClick={() => setStatusFilter('hidden')} />
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary">
              <SearchIcon />
            </span>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Найти блюдо по названию"
              className="w-full rounded-xl border border-border bg-bg-light py-3 pl-10 pr-4 text-sm text-text-primary outline-none transition-colors focus:border-text-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-xl border border-border bg-bg-light px-4 py-3 text-sm text-text-primary outline-none"
          >
            <option value="all">Все позиции</option>
            <option value="active">В продаже</option>
            <option value="stop">Стоп-лист</option>
            <option value="hidden">Скрытые</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <FilterChip active={activeCategory === 'all'} onClick={() => setActiveCategory('all')}>
            Все
          </FilterChip>
          {categoriesLoading
            ? <span className="text-sm text-text-secondary">Загрузка категорий...</span>
            : categories.map((cat) => (
              <FilterChip
                key={cat.id}
                active={activeCategory === cat.slug}
                onClick={() => setActiveCategory(cat.slug)}
              >
                {cat.name}
              </FilterChip>
            ))}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-text-primary">Категории</h2>
            <p className="text-sm text-text-secondary">Создавайте и удаляйте разделы меню</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleCreateCategory();
              }
            }}
            placeholder="Название новой категории"
            className="flex-1 rounded-xl border border-border bg-bg-light px-4 py-3 text-sm text-text-primary outline-none focus:border-text-primary"
          />
          <button
            type="button"
            onClick={() => void handleCreateCategory()}
            disabled={savingCategory || !newCategoryName.trim()}
            className="rounded-xl bg-text-primary px-5 py-3 text-sm font-semibold text-text-inverse disabled:opacity-50"
          >
            {savingCategory ? 'Создание...' : 'Добавить категорию'}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {categories.length === 0 ? (
            <p className="text-sm text-text-secondary">Категорий пока нет</p>
          ) : categories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-bg-light py-2 pl-4 pr-2"
            >
              <span className="text-sm font-medium text-text-primary">{cat.name}</span>
              <button
                type="button"
                onClick={() => setPendingDeleteCategory(cat)}
                className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Удалить
              </button>
            </div>
          ))}
        </div>
      </div>

      {itemsLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton h-80 rounded-2xl" />)}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
          <p className="text-lg font-semibold text-text-primary">Ничего не найдено</p>
          <p className="mt-1 text-sm text-text-secondary">Измените фильтр или добавьте новое блюдо</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className={`overflow-hidden rounded-2xl border bg-surface shadow-sm ${
                item.stop_list ? 'border-amber-300' : 'border-border'
              }`}
            >
              <div className="relative aspect-[4/3] bg-bg-light">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-text-secondary">
                    Нет фото
                  </div>
                )}
                {item.stop_list && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                    <span className="rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-black">
                      Стоп-лист
                    </span>
                  </div>
                )}
                {!item.is_active && !item.stop_list && (
                  <div className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
                    Скрыто
                  </div>
                )}
              </div>
              <div className="space-y-4 p-4">
                <div>
                  <h3 className="text-lg font-bold text-text-primary">{item.name}</h3>
                  <p className="mt-1 text-sm text-text-secondary">
                    {item.categories[0]?.name || 'Без категории'} · {item.quantity} {item.unit}
                  </p>
                  <p className="mt-2 text-xl font-bold text-text-primary">{formatPrice(parseFloat(item.price))}</p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    onClick={() => handleToggleStopList(item)}
                    className={`rounded-xl px-3 py-3 text-sm font-semibold ${
                      item.stop_list
                        ? 'bg-accent text-text-inverse hover:bg-accent-hover'
                        : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                    }`}
                  >
                    {item.stop_list ? 'Вернуть в меню' : 'В стоп-лист'}
                  </button>
                  <button
                    onClick={() => openEdit(item)}
                    className="rounded-xl bg-text-primary px-3 py-3 text-sm font-semibold text-text-inverse hover:opacity-90"
                  >
                    Редактировать
                  </button>
                  <button
                    onClick={() => setPendingDelete(item)}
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
        <ItemEditor
          mode={editorMode}
          item={editingItem}
          categories={categories}
          onClose={() => setEditorOpen(false)}
          onSaved={async () => {
            await refreshMenu();
            setEditorOpen(false);
          }}
          onDelete={editingItem ? () => setPendingDelete(editingItem) : undefined}
        />
      )}

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-text-primary">Удалить блюдо?</h2>
            <p className="mt-2 text-sm text-text-secondary">
              «{pendingDelete.name}» исчезнет из меню. Это действие нельзя отменить.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Удаление...' : 'Удалить'}
              </button>
              <button
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-text-primary hover:bg-bg-light"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingDeleteCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !deleting && setPendingDeleteCategory(null)}>
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-text-primary">Удалить категорию?</h2>
            <p className="mt-2 text-sm text-text-secondary">
              «{pendingDeleteCategory.name}» будет удалена. Блюда останутся, просто без этой категории.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => void handleDeleteCategory()}
                disabled={deleting}
                className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Удаление...' : 'Удалить'}
              </button>
              <button
                onClick={() => setPendingDeleteCategory(null)}
                disabled={deleting}
                className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-text-primary hover:bg-bg-light"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ItemEditor({
  mode,
  item,
  categories,
  onClose,
  onSaved,
  onDelete,
}: {
  mode: EditorMode;
  item: MenuItem | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onDelete?: () => void;
}) {
  const { add: addToast } = useToast();
  const { mutate } = useSWRConfig();
  const [name, setName] = useState(item?.name || '');
  const [description, setDescription] = useState(item?.description || '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [quantity, setQuantity] = useState(item ? String(item.quantity) : '');
  const [unit, setUnit] = useState(item?.unit || 'г');
  const [categoryId, setCategoryId] = useState(String(item?.categories[0]?.id || ''));
  const [imageUrl, setImageUrl] = useState(item?.image_url || '');
  const [isActive, setIsActive] = useState(item?.is_active ?? true);
  const [isStopList, setIsStopList] = useState(item?.stop_list ?? false);
  const [newCategoryName, setNewCategoryName] = useState('');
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
      const { url } = await uploadFile(file, 'menu');
      setImageUrl(url);
      addToast({ message: 'Изображение загружено', type: 'success' });
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Ошибка загрузки изображения', type: 'error' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const created = await createCategory({ name: newCategoryName.trim() });
      setCategoryId(String(created.id));
      setNewCategoryName('');
      addToast({ message: 'Категория создана', type: 'success' });
      await mutate('/admin/menu/categories');
      await mutate('/menu/categories');
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Ошибка при создании категории', type: 'error' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price) {
      addToast({ message: 'Заполните название и цену', type: 'error' });
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      price,
      quantity: quantity || '1',
      unit,
      is_active: isActive,
      stop_list: isStopList,
      image_url: imageUrl,
      category_ids: categoryId ? [parseInt(categoryId, 10)] : [],
    };

    setIsSaving(true);
    try {
      if (mode === 'edit' && item) {
        await updateMenuItem(item.id, payload);
        addToast({ message: 'Блюдо обновлено', type: 'success' });
      } else {
        await createMenuItem(payload);
        addToast({ message: 'Блюдо добавлено', type: 'success' });
      }
      await onSaved();
    } catch (error: unknown) {
      addToast({ message: error instanceof Error ? error.message : 'Не удалось сохранить блюдо', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-xl flex-col bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">
              {mode === 'edit' ? 'Редактирование' : 'Новое блюдо'}
            </h2>
            <p className="text-sm text-text-secondary">
              {mode === 'edit' ? item?.name : 'Заполните карточку и сразу опубликуйте'}
            </p>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 hover:bg-bg-light" aria-label="Закрыть">
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
            <Field label="Название" required>
              <input value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} placeholder="Например, люля-кебаб" required />
            </Field>
            <Field label="Описание">
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={`${fieldClass} resize-none`} placeholder="Коротко о составе и подаче" />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Цена" required>
                <input value={price} onChange={(e) => setPrice(e.target.value)} className={fieldClass} placeholder="490" required />
              </Field>
              <Field label="Вес / объём">
                <input value={quantity} onChange={(e) => setQuantity(e.target.value)} className={fieldClass} placeholder="300" />
              </Field>
              <Field label="Единица">
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className={fieldClass}>
                  <option value="г">г</option>
                  <option value="мл">мл</option>
                  <option value="шт">шт</option>
                </select>
              </Field>
            </div>

            <Field label="Категория">
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={fieldClass}>
                <option value="">Без категории</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              <div className="mt-2 flex gap-2">
                <input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className={fieldClass}
                  placeholder="Новая категория"
                />
                <button type="button" onClick={handleCreateCategory} className="rounded-xl border border-border px-4 text-sm font-medium hover:bg-bg-light">
                  Создать
                </button>
              </div>
            </Field>

            <Field label="Фото">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border px-4 py-8 text-center hover:border-text-primary">
                <p className="text-sm font-medium text-text-primary">{isUploading ? 'Загрузка...' : 'Нажмите, чтобы загрузить'}</p>
                <p className="mt-1 text-xs text-text-secondary">JPG или PNG</p>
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

            <div className="grid grid-cols-2 gap-3">
              <Toggle checked={isActive} onChange={setIsActive} label="Показывать гостям" />
              <Toggle checked={isStopList} onChange={setIsStopList} label="Стоп-лист" />
            </div>
          </div>

          <div className="flex gap-3 border-t border-border px-6 py-4">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 rounded-xl bg-text-primary px-4 py-3 text-sm font-semibold text-text-inverse disabled:opacity-60"
            >
              {isSaving ? 'Сохранение...' : mode === 'edit' ? 'Сохранить изменения' : 'Добавить блюдо'}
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

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-medium ${
        checked ? 'border-text-primary bg-bg-light' : 'border-border'
      }`}
    >
      <span>{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-text-primary' : 'bg-border'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'left-5' : 'left-0.5'}`} />
      </span>
    </button>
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
      className={`rounded-2xl border p-4 text-left shadow-sm transition-colors ${
        active ? 'border-text-primary bg-bg-light' : 'border-border bg-surface hover:bg-bg-light/70'
      }`}
    >
      <p className="text-xs text-text-secondary">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${valueClass}`}>{value}</p>
    </button>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
        active ? 'bg-text-primary text-text-inverse' : 'bg-bg-light text-text-secondary hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  );
}

function PlusIcon() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
