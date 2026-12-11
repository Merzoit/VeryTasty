'use client';

import { useEffect, useState } from 'react';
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
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPaused(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  const promoList = Array.isArray(promotions)
    ? promotions
    : Array.isArray(initialPromotions)
      ? initialPromotions
      : [];

  const activePromotions = promoList.filter((p) => p.status !== 'draft' && p.status !== 'ended');
  const count = activePromotions.length;
  const current = count ? slide % count : 0;

  useEffect(() => {
    if (count < 2 || paused || hovered || focused || selected) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setSlide((value) => (value + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [count, paused, hovered, focused, selected, current]);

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
    <section
      className="space-y-5"
      aria-label="Акции и предложения"
      aria-roledescription="карусель"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <SectionHeader />

      {activePromotions.length > 0 ? (
        <div className="space-y-4">
          <div role="group" aria-roledescription="слайд" aria-label={`${current + 1} из ${count}`}>
            <PromoCard
              key={activePromotions[current].id}
              promo={activePromotions[current]}
              featured
              onClick={() => setSelected(activePromotions[current])}
            />
          </div>
          {count > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" aria-label="Предыдущая акция" className="h-11 w-11 rounded-full border border-border text-text-primary hover:bg-bg-light" onClick={() => setSlide((current + count - 1) % count)}>←</button>
              {activePromotions.map((promo, index) => (
                <button
                  key={promo.id}
                  type="button"
                  aria-label={`Акция ${index + 1}: ${promo.title}`}
                  aria-current={index === current ? 'true' : undefined}
                  className="flex h-11 w-8 items-center justify-center"
                  onClick={() => setSlide(index)}
                >
                  <span className={`h-2.5 rounded-full transition-all motion-reduce:transition-none ${index === current ? 'w-6 bg-accent' : 'w-2.5 bg-text-muted'}`} />
                </button>
              ))}
              <button type="button" aria-label="Следующая акция" className="h-11 w-11 rounded-full border border-border text-text-primary hover:bg-bg-light" onClick={() => setSlide((current + 1) % count)}>→</button>
              <button type="button" aria-label={paused ? 'Включить смену акций' : 'Приостановить смену акций'} aria-pressed={paused} className="min-h-11 rounded-full border border-border px-4 text-small text-text-primary hover:bg-bg-light" onClick={() => setPaused((value) => !value)}>{paused ? 'Продолжить' : 'Пауза'}</button>
            </div>
          )}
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
