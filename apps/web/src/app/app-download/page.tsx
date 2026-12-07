import Link from 'next/link';

export const metadata = { title: 'Приложение «Особо Вкусно»' };

export default function AppDownloadPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="rounded-3xl bg-bg-dark px-6 py-12 text-center text-on-dark sm:p-16">
        <h1 className="font-serif text-3xl sm:text-5xl">Приложение еще на регистрации.</h1>
        <Link href="/menu" className="mt-7 inline-flex min-h-11 items-center rounded-full bg-on-dark px-5 font-semibold text-bg-dark hover:underline">
          Смотреть меню
        </Link>
      </section>
    </div>
  );
}
