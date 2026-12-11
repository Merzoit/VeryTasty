'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { DishCard } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { DishCardSkeleton } from '@/components/ui/Skeleton';
import { useMenuItems, useCategories } from '@/hooks/use-api';
import { useCart } from '@/stores/cart-store';
import { useToast } from '@/stores/toast-store';
import { cn, formatPrice } from '@/lib/utils';
import type { MenuItem } from '@/lib/types';

const pageSize = 12;
const dishGrid = 'grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

export default function MenuPage() {
  const { data: categories, isLoading: categoriesLoading, error: categoriesError, mutate: reloadCategories } = useCategories();
  const { data: itemsData, isLoading: itemsLoading, error: itemsError, mutate: reloadItems } = useMenuItems();
  const items: MenuItem[] | undefined = itemsData;
  const { addItem } = useCart();
  const { add: addToast } = useToast();
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const categoryOptions = [{ slug: 'all', name: 'Все блюда' }, ...(categories ?? [])];
  const activeCategoryName = categoryOptions.find(({ slug }) => slug === activeCategory)?.name ?? 'Все блюда';

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('ru-RU');
    return (items ?? []).filter((item) =>
      item.is_active && !item.stop_list &&
      (activeCategory === 'all' || item.categories.some(({ slug }) => slug === activeCategory)) &&
      (!query || [item.name, item.description].some((text) => text?.toLocaleLowerCase('ru-RU').includes(query))),
    );
  }, [items, activeCategory, searchQuery]);

  function showResults() {
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: 'start' });
  }

  function chooseCategory(slug: string) {
    setActiveCategory(slug);
    setSearchQuery('');
    setVisibleCount(pageSize);
  }

  function handleAddToCart(item: MenuItem) {
    addItem({
      menuItemId: item.id,
      name: item.name,
      price: parseFloat(item.price),
      unit: item.unit,
      image_url: item.image_url || undefined,
    });
    addToast({ message: `${item.name} добавлен в заявку`, type: 'success' });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-28 pt-6 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex flex-col gap-5 rounded-3xl bg-bg-dark px-5 py-5 text-on-dark sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-7">
        <h1 className="font-serif text-5xl leading-none sm:text-6xl">Меню</h1>
        <form role="search" className="relative w-full sm:max-w-sm" onSubmit={(event) => {
          event.preventDefault();
          showResults();
        }}>
          <svg aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-text-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="m15 15 4 4" strokeLinecap="round" />
          </svg>
          <Input
            type="search"
            enterKeyHint="search"
            className="min-h-12 pl-11"
            placeholder="Название или ингредиент"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setActiveCategory('all');
              setVisibleCount(pageSize);
            }}
            aria-label="Поиск по меню"
          />
        </form>
      </div>

      <nav aria-labelledby="menu-categories" className="scroll-mt-24 rounded-2xl border border-border bg-surface p-3 sm:p-4">
        <h2 id="menu-categories" className="mb-2 scroll-mt-24 text-sm font-semibold text-text-primary">Категория меню</h2>
        <div className="relative md:hidden">
          <select
            aria-labelledby="menu-categories"
            id="menu-category-select"
            value={activeCategory}
            onChange={(event) => chooseCategory(event.target.value)}
            className="min-h-12 w-full appearance-none rounded-xl border border-border-strong bg-bg-light py-2 pl-3 pr-10 text-base font-semibold text-text-primary"
          >
            {categoryOptions.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </select>
          <svg aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-text-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="hidden flex-wrap gap-2 md:flex">
          {categoryOptions.map(({ slug, name }) => (
            <button
              key={slug}
              type="button"
              onClick={() => chooseCategory(slug)}
              aria-pressed={slug === activeCategory}
              className={cn(
                'min-h-11 rounded-full border px-3 py-2 text-sm font-semibold leading-tight transition-colors',
                slug === activeCategory
                  ? 'border-accent bg-accent text-text-inverse'
                  : 'border-border bg-bg-light text-text-primary hover:border-accent',
              )}
            >
              {name}
            </button>
          ))}
        </div>
        {categoriesLoading && !categories && <p role="status" className="mt-2 text-sm text-text-secondary">Загрузка категорий…</p>}
        {categoriesError && !categories && (
          <button type="button" onClick={() => void reloadCategories()} className="mt-2 text-sm text-accent underline">
            Повторить загрузку категорий
          </button>
        )}
      </nav>

      <section aria-labelledby="menu-results">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
          <h2 id="menu-results" ref={resultsHeading} tabIndex={-1}
            className="scroll-mt-24 font-serif text-2xl text-text-primary focus:outline-none sm:text-3xl">
            {searchQuery.trim() ? 'Результаты поиска' : activeCategoryName}
          </h2>
          <div className="flex items-center gap-3 text-sm text-text-secondary">
            <p aria-live="polite">
              {items ? `${Math.min(visibleCount, filteredItems.length)} из ${filteredItems.length}` : null}
            </p>
            <a href="#menu-categories" className="text-accent underline underline-offset-2">К категориям</a>
          </div>
        </div>
        {itemsLoading && !items ? (
          <div className={dishGrid} aria-busy="true">
            {Array.from({ length: 8 }, (_, index) => <DishCardSkeleton key={index} />)}
          </div>
        ) : itemsError && !items ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center">
            <p className="text-text-secondary">Не удалось загрузить меню.</p>
            <button type="button" onClick={() => void reloadItems()} className="mt-2 font-semibold text-accent underline">
              Попробовать снова
            </button>
          </div>
        ) : filteredItems.length ? (
          <>
            <div className={dishGrid}>
              {filteredItems.slice(0, visibleCount).map((item) => (
                <DishCard key={item.id} item={item} onAdd={() => handleAddToCart(item)} />
              ))}
            </div>
            {visibleCount < filteredItems.length && (
              <div className="mt-6 text-center">
                <button type="button" onClick={() => setVisibleCount((count) => count + pageSize)}
                  className="min-h-12 rounded-full border border-accent bg-surface px-6 font-semibold text-accent transition-colors hover:bg-accent hover:text-text-inverse focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  Показать ещё блюда
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center">
            <p className="text-text-secondary">Блюда не найдены.</p>
            {(searchQuery || activeCategory !== 'all') && (
              <button type="button" onClick={() => chooseCategory('all')} className="mt-2 font-semibold text-accent underline">
                Показать все блюда
              </button>
            )}
          </div>
        )}
      </section>

      <FloatingCheckoutButton />
    </div>
  );
}

function FloatingCheckoutButton() {
  const { itemCount, total } = useCart();
  if (itemCount === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <Link
        href="/checkout"
        className="pointer-events-auto flex w-full max-w-md items-center justify-between rounded-full border border-white/20 bg-bg-dark px-5 py-3 text-on-dark shadow-2xl"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-on-dark font-bold text-bg-dark">
            {itemCount}
          </span>
          <span className="font-semibold">К оформлению</span>
        </span>
        <span className="font-bold">{formatPrice(total)}</span>
      </Link>
    </div>
  );
}
