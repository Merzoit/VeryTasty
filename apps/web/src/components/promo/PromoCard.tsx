'use client';

import { formatPromoDiscount, formatPromoPeriod } from '@/lib/utils';
import type { Promotion } from '@/lib/types';

export function PromoCard({
  promo,
  featured = false,
  onClick,
}: {
  promo: Promotion;
  featured?: boolean;
  onClick?: () => void;
}) {
  const discount = promo.promotion_type === 'code' ? 'Промокод' : formatPromoDiscount(promo);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full overflow-hidden rounded-3xl text-left shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
        featured ? 'min-h-[280px] sm:min-h-[340px]' : 'min-h-[240px]'
      }`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-bg-dark via-bg-card-dark to-accent">
        {promo.image_url ? (
          <img
            src={promo.image_url}
            alt=""
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : null}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />

      <div className="relative flex h-full min-h-[inherit] flex-col justify-between p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          {promo.promotion_type !== 'advert' && <span className="rounded-full bg-accent px-3 py-1 text-caption font-bold text-text-inverse shadow-lg">
            {discount}
          </span>}
          {promo.promotion_type !== 'advert' && <span className="rounded-full bg-black/35 px-3 py-1 text-caption text-white backdrop-blur-sm">
            {formatPromoPeriod(promo.start_at, promo.end_at)}
          </span>}
        </div>

        <div className="space-y-2">
          <h3 className={`font-bold leading-tight text-white ${featured ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>
            {promo.title}
          </h3>
          {promo.description ? (
            <p className="line-clamp-2 text-small text-white/80">{promo.description}</p>
          ) : null}
          <p className="pt-1 text-small font-semibold text-white">
            Смотреть условия →
          </p>
        </div>
      </div>
    </button>
  );
}

export function PromoModal({
  promotion,
  onClose,
}: {
  promotion: Promotion;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Условия акции: ${promotion.title}`}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-3xl bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] bg-bg-dark">
          {promotion.image_url ? (
            <img src={promotion.image_url} alt={promotion.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-bg-dark to-accent" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <button
            onClick={onClose}
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm"
            aria-label="Закрыть"
          >
            ×
          </button>
          <div className="absolute bottom-4 left-5 right-5">
            {promotion.promotion_type !== 'advert' && <span className="mb-2 inline-block rounded-full bg-accent px-3 py-1 text-caption font-bold text-text-inverse">
              {promotion.promotion_type === 'code' ? 'Промокод' : formatPromoDiscount(promotion)}
            </span>}
            <h2 className="text-2xl font-bold text-white">{promotion.title}</h2>
          </div>
        </div>
        <div className="space-y-5 p-6">
          {promotion.description ? (
            <p className="text-body text-text-secondary">{promotion.description}</p>
          ) : null}
          {promotion.promotion_type !== 'advert' && <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-bg-light p-4">
              <p className="text-caption text-text-muted">Скидка</p>
              <p className="mt-1 font-bold text-accent">{formatPromoDiscount(promotion)}</p>
            </div>
            <div className="rounded-2xl bg-bg-light p-4">
              <p className="text-caption text-text-muted">Период</p>
              <p className="mt-1 font-bold text-text-primary">
                {formatPromoPeriod(promotion.start_at, promotion.end_at)}
              </p>
            </div>
          </div>}
          <button
            type="button"
            className="w-full rounded-2xl bg-accent py-3 font-semibold text-text-inverse hover:bg-accent-hover"
            onClick={onClose}
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}
