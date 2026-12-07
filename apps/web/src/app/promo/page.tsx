'use client';

import { useState } from 'react';
import { DishCardSkeleton } from '@/components/ui/Skeleton';
import { PromoCard, PromoModal } from '@/components/promo/PromoCard';
import { usePromotions } from '@/hooks/use-api';
import type { Promotion } from '@/lib/types';

export default function PromoPage() {
  const { data: promotions, isLoading } = usePromotions();
  const [selectedPromotion, setSelectedPromotion] = useState<Promotion | null>(null);

  const activePromotions = (Array.isArray(promotions) ? promotions : []).filter(
    (p) => p.status !== 'draft' && p.status !== 'ended'
  );
  const [featured, ...rest] = activePromotions;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-3 text-center">
        <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">Предложения</p>
        <h1 className="text-h1 font-bold text-text-primary">Акции для гостей</h1>
        <p className="text-body text-text-secondary">
          Скидки и специальные предложения ресторана — выбирайте и применяйте при оформлении заявки.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <DishCardSkeleton key={i} />
          ))}
        </div>
      ) : activePromotions.length > 0 ? (
        <div className="space-y-6">
          {featured ? (
            <PromoCard promo={featured} featured onClick={() => setSelectedPromotion(featured)} />
          ) : null}
          {rest.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {rest.map((promo) => (
                <PromoCard key={promo.id} promo={promo} onClick={() => setSelectedPromotion(promo)} />
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-3xl border border-border bg-surface px-6 py-16 text-center shadow-sm">
          <p className="text-4xl">🎁</p>
          <p className="mt-4 text-h3 font-bold text-text-primary">Сейчас нет активных акций</p>
          <p className="mt-2 text-body text-text-secondary">Загляните позже — мы обновляем предложения</p>
        </div>
      )}

      {selectedPromotion && (
        <PromoModal promotion={selectedPromotion} onClose={() => setSelectedPromotion(null)} />
      )}
    </div>
  );
}
