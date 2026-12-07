'use client';

import { useState } from 'react';
import { usePromotions } from '@/hooks/use-api';
import { DishCardSkeleton } from '@/components/ui/Skeleton';
import { PromoCard, PromoModal } from '@/components/promo/PromoCard';
import Link from 'next/link';
import type { Promotion } from '@/lib/types';

export default function ActivePromotions({
  initialPromotions = [],
}: {
  initialPromotions?: Promotion[];
}) {
  const { data: promotions, isLoading } = usePromotions();
  const [selected, setSelected] = useState<Promotion | null>(null);

  const promoList = Array.isArray(promotions)
    ? promotions
    : Array.isArray(initialPromotions)
      ? initialPromotions
      : [];

  const activePromotions = promoList.filter((p) => p.status !== 'draft' && p.status !== 'ended');

  if (isLoading && activePromotions.length === 0) {
    return (
      <section className="space-y-8">
        <SectionHeader />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <DishCardSkeleton />
          <DishCardSkeleton />
          <DishCardSkeleton />
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-8">
      <SectionHeader />

      {activePromotions.length > 0 ? (
        <div className={`grid gap-6 ${activePromotions.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
          {activePromotions.slice(0, 4).map((promo, index) => (
            <PromoCard
              key={promo.id}
              promo={promo}
              featured={index === 0 && activePromotions.length === 1}
              onClick={() => setSelected(promo)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-border bg-surface px-6 py-12 text-center">
          <p className="text-4xl">🎁</p>
          <p className="mt-4 text-body text-text-secondary">Сейчас нет активных акций</p>
        </div>
      )}

      {selected && <PromoModal promotion={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

function SectionHeader() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">Для вас</p>
        <h2 className="mt-2 text-h2 font-bold text-text-primary">Акции и предложения</h2>
      </div>
      <Link href="/promo" className="text-small font-semibold text-accent hover:underline">
        Все акции →
      </Link>
    </div>
  );
}
