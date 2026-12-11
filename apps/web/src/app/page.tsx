import Link from 'next/link';
import Image from 'next/image';
import { DishCard } from '@/components/ui/Card';
import { apiRequest, getPromotions } from '@/lib/api-client';
import { restaurant } from '@/lib/restaurant';
import type { MenuItem, Promotion } from '@/lib/types';

import ActivePromotions from '@/components/club/ActivePromotions';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Получает избранные блюда для отображения на главной
 */
async function getFeaturedItems(): Promise<MenuItem[]> {
  try {
    const items = await apiRequest<MenuItem[]>('/menu/items/');
    return items.filter((item) => item.is_active && !item.stop_list).slice(0, 4);
  } catch (error) {
    console.error('Failed to fetch menu items:', error);
    return [];
  }
}

async function getHomePromotions(): Promise<Promotion[]> {
  try {
    const promotions = await getPromotions();
    return Array.isArray(promotions) ? promotions : [];
  } catch (error) {
    console.error('Failed to fetch promotions:', error);
    return [];
  }
}

/**
 * Главная страница ресторана
 * Отображает hero-блок, избранные блюда, превью карты гостя и акции
 */
export default async function HomePage() {
  const [featuredItems, promotions] = await Promise.all([
    getFeaturedItems(),
    getHomePromotions(),
  ]);
  const heroDish = featuredItems.find(({ image_url }) => image_url);

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <ActivePromotions initialPromotions={promotions} />
      <section className="grid items-center gap-10 md:grid-cols-2 md:gap-12 lg:gap-16">
        <div className="min-w-0 space-y-6 sm:space-y-8">
          <h1 className="text-h1 font-bold leading-tight text-text-primary">
            С огня — <br />
            к вашему столу
          </h1>
          <p className="max-w-xl text-body leading-relaxed text-text-secondary md:text-lg">
            Выбирайте любимые блюда и открывайте предложения для гостей
            ресторана.
          </p>
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <Link
              href="/menu"
              className="inline-block rounded-2xl bg-accent px-6 py-3 font-semibold text-text-inverse shadow-lg hover:bg-accent-hover"
            >
              Смотреть меню
            </Link>
            <Link
              href="/club"
              className="inline-block rounded-2xl bg-bg-dark px-6 py-3 font-semibold text-on-dark shadow-lg hover:opacity-90"
            >
              Карта гостя
            </Link>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-secondary">
            <a href={restaurant.mapHref} className="underline underline-offset-4">{restaurant.shortAddress}</a>
            <a href={restaurant.phoneHref} className="whitespace-nowrap underline underline-offset-4">{restaurant.phone}</a>
            <span>{restaurant.hours}</span>
          </div>
        </div>

        <div className="relative aspect-[4/3] w-full min-w-0 overflow-hidden rounded-3xl bg-bg-light shadow-2xl md:aspect-[16/10]">
          {heroDish ? (
            <Image
              src={heroDish.image_url}
              alt={heroDish.name}
              fill
              priority
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-text-secondary gap-4">
              <svg
                className="w-24 h-24 opacity-30"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <span className="text-body">Фото блюда</span>
            </div>
          )}
        </div>
      </section>

      {/* Featured Dishes — избранные блюда */}
      <section className="space-y-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="min-w-0 text-h2 font-bold text-text-primary">
            Что попробуем сегодня?
          </h2>
          <Link
            href="/menu"
            className="inline-flex shrink-0 items-center gap-2 font-semibold text-accent hover:underline"
          >
            Всё меню
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {featuredItems.length ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredItems.map((item) => <DishCard key={item.id} item={item} />)}
          </div>
        ) : (
          <p className="text-text-secondary">Откройте меню, чтобы посмотреть блюда и цены.</p>
        )}
      </section>



      {/* Promotions — акции и предложения */}
    </div>
  );
}
