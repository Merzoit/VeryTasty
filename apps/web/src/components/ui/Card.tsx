'use client';

import Image from 'next/image';
import { cn, formatPrice } from '@/lib/utils';
import type { MenuItem } from '@/lib/types';

interface DishCardProps {
  item: MenuItem;
  onAdd?: () => void;
  className?: string;
}

const quantityFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

export function DishCard({ item, onAdd, className }: DishCardProps) {
  const description = item.description ?? '';

  return (
    <article
      className={cn(
        'group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-shadow duration-200 hover:shadow-md',
        className,
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg-light">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
            sizes="(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: 480px) 50vw, 100vw"
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-text-secondary">Нет фото</div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-auto">
          <h3 className="mb-1.5 text-lg font-bold leading-tight text-text-primary">{item.name}</h3>
          {description.length > 110 ? (
            <details className="text-small leading-relaxed text-text-secondary">
              <summary className="cursor-pointer text-accent">Состав и описание</summary>
              <p className="mt-1 whitespace-pre-line">{description}</p>
            </details>
          ) : description && (
            <p className="text-small leading-relaxed text-text-secondary">{description}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-3">
          <div>
            <div className="text-lg font-bold leading-tight text-text-primary">{formatPrice(item.price)}</div>
            <div className="text-sm text-text-secondary">{quantityFormat.format(Number(item.quantity))} {item.unit}</div>
          </div>
          {item.stop_list ? (
            <span className="text-sm font-semibold text-error">Нет в наличии</span>
          ) : onAdd && (
            <button type="button" onClick={onAdd}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-3 text-sm font-semibold text-text-inverse transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              aria-label={`Добавить ${item.name} в заявку`}>
              <svg aria-hidden="true" className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeWidth="2" d="M12 5v14M5 12h14" />
              </svg>
              В заявку
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Тёмная карточка для акций, промокодов и превью карты гостя
 */
interface DarkCardProps {
  children: React.ReactNode;
  className?: string;
}

export function DarkCard({ children, className }: DarkCardProps) {
  return (
    <div
      className={cn(
        'bg-gradient-to-br from-bg-card-dark to-bg-dark text-on-dark rounded-xl p-6 sm:p-8 transition-all duration-300 hover:shadow-xl border border-white border-opacity-10',
        className
      )}
    >
      {children}
    </div>
  );
}
