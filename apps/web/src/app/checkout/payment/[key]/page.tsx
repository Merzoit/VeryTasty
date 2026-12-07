'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getPaymentStatus } from '@/lib/api-client';

export default function CheckoutPaymentPage() {
  const { key } = useParams<{ key: string }>();
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    async function check() {
      try {
        const { payment_status } = await getPaymentStatus(key);
        if (!active) return;
        setStatus(payment_status);
        if (payment_status === 'pending' && ++attempts < 8) timer = setTimeout(check, 3500);
      } catch {
        if (active) setStatus('unavailable');
      }
    }
    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key]);

  const titles: Record<string, string> = {
    loading: 'Проверяем оплату',
    pending: 'Ждём подтверждения оплаты',
    succeeded: 'Оплата подтверждена',
    canceled: 'Платёж отменён',
    unavailable: 'Не удалось проверить оплату',
  };
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{titles[status]}</h1>
      {(status === 'pending' || status === 'unavailable') && (
        <button className="mt-4 underline" onClick={() => window.location.reload()}>Проверить ещё раз</button>
      )}
      <Link className="mt-6 block underline" href="/menu">Вернуться в меню</Link>
    </main>
  );
}
