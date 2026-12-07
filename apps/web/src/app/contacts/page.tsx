import { RestaurantSocialLinks } from '@/components/layout/RestaurantSocialLinks';
import { restaurant } from '@/lib/restaurant';

export const metadata = { title: 'Контакты ресторана «Особо Вкусно»' };

export default function ContactsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="mb-6 font-serif text-5xl text-text-primary sm:text-6xl">Контакты</h1>
      <div className="grid gap-4 md:grid-cols-[1.25fr_1fr]">
        <section className="rounded-3xl bg-bg-dark p-6 text-on-dark sm:p-8">
          <h2 className="text-sm font-semibold">Адрес ресторана</h2>
          <address className="mt-3 max-w-md text-2xl not-italic sm:text-3xl">{restaurant.address}</address>
          <p className="mt-3 text-sm text-on-dark-muted">{restaurant.hours}</p>
          <a href={restaurant.mapHref} target="_blank" rel="noreferrer"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-on-dark px-4 font-semibold text-bg-dark hover:underline">
            <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
              <path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z" />
              <circle cx="12" cy="10" r="2" />
            </svg>
            Открыть карту
          </a>
        </section>

        <section className="rounded-3xl border border-border bg-surface p-6 text-text-primary sm:p-8">
          <h2 className="text-sm font-semibold text-text-secondary">Телефон ресторана</h2>
          <a href={restaurant.phoneHref} className="mt-3 inline-block text-2xl font-semibold hover:text-accent sm:text-3xl">
            {restaurant.phone}
          </a>
          <h3 className="mb-3 mt-6 text-sm font-semibold text-text-secondary">Написать нам</h3>
          <RestaurantSocialLinks className="flex flex-wrap gap-2" />
        </section>
      </div>
    </div>
  );
}
