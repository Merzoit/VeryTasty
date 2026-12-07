'use client';

import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/stores/cart-store';
import { useToast } from '@/stores/toast-store';
import { useAuth } from '@/hooks/use-auth';
import { useLoyaltyBalance, usePromotions } from '@/hooks/use-api';
import { CheckoutFormSchema } from '@/lib/validation';
import { applyPromoDiscount, formatPhone, formatPrice, formatPromoDiscount, normalizePhone } from '@/lib/utils';
import { createOrder, getPaymentOptions } from '@/lib/api-client';
import { LoginModal } from '@/components/ui/LoginModal';
import Link from 'next/link';
import type { Promotion } from '@/lib/types';

const PAYMENT_METHODS = [
  { id: 'cash', label: 'Наличными' },
  { id: 'card', label: 'Картой' },
  { id: 'online', label: 'Онлайн' },
];

export default function CheckoutPage() {
  const { items, total, clear } = useCart();
  const { add: addToast } = useToast();
  const { user } = useAuth();
  const { data: loyaltyData, mutate: refreshLoyalty } = useLoyaltyBalance();
  const { data: promotionsData } = usePromotions();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [phoneState, setPhoneState] = useState('');
  const [phoneMask, setPhoneMask] = useState('');
  const [comment, setComment] = useState('');
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [onlineAvailable, setOnlineAvailable] = useState(false);
  const paymentAttempt = useRef<{ payload: string; key: string } | null>(null);
  const [selectedPromoId, setSelectedPromoId] = useState<number | null>(null);
  const [contactsFilled, setContactsFilled] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const availablePromos = (Array.isArray(promotionsData) ? promotionsData : []).filter(
    (promo) => promo.status !== 'draft' && promo.status !== 'ended'
  );
  const selectedPromo: Promotion | null =
    selectedPromoId == null
      ? null
      : availablePromos.find((promo) => promo.id === selectedPromoId) || null;

  const loyaltyBalance = parseFloat(loyaltyData?.balance_cached || '0');
  const discountedTotal = applyPromoDiscount(total, selectedPromo);
  const maxDeductible = Math.min(loyaltyBalance, discountedTotal);
  const loyaltyDiscount = useLoyaltyPoints ? maxDeductible : 0;
  const finalTotal = Math.max(0, discountedTotal - loyaltyDiscount);
  const promoDiscount = Math.max(0, total - discountedTotal);

  useEffect(() => {
    getPaymentOptions().then(({ online }) => setOnlineAvailable(online)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user || contactsFilled) return;
    setName((current) => current || user.name || '');
    if (user.phone) {
      setPhoneMask(formatPhone(user.phone));
      setPhoneState(user.phone.replace(/\D/g, ''));
    }
    setContactsFilled(true);
  }, [user, contactsFilled]);

  useEffect(() => {
    if (user) {
      refreshLoyalty();
    } else {
      setUseLoyaltyPoints(false);
    }
  }, [user, refreshLoyalty]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value);
    setPhoneMask(formatted);
    setPhoneState(formatted.replace(/\D/g, ''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (items.length === 0) {
      addToast({ message: 'Корзина пуста', type: 'error' });
      return;
    }

    const result = CheckoutFormSchema.safeParse({
      name,
      phone: phoneState.replace(/\D/g, ''),
      comment,
    });

    if (!result.success) {
      addToast({ message: result.error.errors[0].message, type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        items: items.map((item) => ({
          menu_item: item.menuItemId,
          name_snapshot: item.name,
          price_snapshot: item.price.toString(),
          qty: item.qty,
        })),
        comment,
        channel: 'web',
        promotion_id: selectedPromo ? selectedPromo.id : null,
        guest_name: name.trim(),
        guest_phone: normalizePhone(phoneMask || phoneState),
        loyalty_points: useLoyaltyPoints ? loyaltyDiscount : 0,
        payment_method: paymentMethod,
      };
      if (paymentMethod === 'online') {
        const serialized = JSON.stringify(payload);
        if (paymentAttempt.current?.payload !== serialized) {
          paymentAttempt.current = { payload: serialized, key: crypto.randomUUID() };
        }
        const key = paymentAttempt.current.key;
        const payment = await createOrder({ ...payload, checkout_key: key });
        if (payment.payment_status === 'canceled') {
          paymentAttempt.current = null;
          throw new Error('Платёж отменён. Попробуйте ещё раз.');
        }
        if (payment.payment_status === 'succeeded') {
          clear();
          window.location.assign(`/checkout/payment/${key}`);
          return;
        }
        if (!payment.confirmation_url) throw new Error('Не удалось открыть страницу оплаты.');
        clear();
        window.location.assign(payment.confirmation_url);
        return;
      }
      await createOrder(payload);
      setSubmitted(true);
      addToast({ message: 'Заявка отправлена! Мы свяжемся с вами.', type: 'success' });
      clear();
    } catch (error) {
      addToast({ message: error instanceof Error ? error.message : 'Не удалось отправить заявку.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-success text-3xl text-text-inverse">✓</div>
        <h1 className="mt-6 text-h2 font-bold text-text-primary">Заявка отправлена</h1>
        <p className="mt-3 text-body text-text-secondary">
          Мы получили заказ и скоро свяжемся с вами для подтверждения.
        </p>
        <Link
          href="/menu"
          className="mt-8 rounded-2xl bg-accent px-8 py-3 font-semibold text-text-inverse hover:bg-accent-hover"
        >
          Вернуться в меню
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent/10 text-accent">
          <svg className="h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        <h1 className="mt-6 text-h2 font-bold text-text-primary">Корзина пуста</h1>
        <p className="mt-3 text-body text-text-secondary">Добавьте блюда из меню — и оформите заявку за минуту.</p>
        <Link
          href="/menu"
          className="mt-8 rounded-2xl bg-accent px-8 py-3 font-semibold text-text-inverse hover:bg-accent-hover"
        >
          Открыть меню
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10">
      <div className="mb-8">
        <p className="text-caption font-semibold uppercase tracking-[0.2em] text-accent">Оформление</p>
        <h1 className="mt-2 text-h1 font-bold text-text-primary md:text-[44px]">Ваша заявка</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          {items.map((item) => (
            <CartItem key={item.menuItemId} item={item} />
          ))}

          {availablePromos.length > 0 && (
            <section className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-text-primary">Акция</h2>
                  <p className="mt-1 text-small text-text-secondary">
                    {selectedPromo ? 'Нажмите ещё раз, чтобы отменить' : 'Необязательно — можно оформить без акции'}
                  </p>
                </div>
                {selectedPromo ? (
                  <button
                    type="button"
                    onClick={() => setSelectedPromoId(null)}
                    className="shrink-0 text-small font-semibold text-text-muted hover:text-error"
                  >
                    Отменить
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {availablePromos.map((promo) => (
                  <PromoChoice
                    key={promo.id}
                    active={selectedPromoId === promo.id}
                    title={promo.title}
                    subtitle={formatPromoDiscount(promo)}
                    onClick={() =>
                      setSelectedPromoId((current) => (current === promo.id ? null : promo.id))
                    }
                  />
                ))}
              </div>
            </section>
          )}

          <section className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-lg font-bold text-text-primary">Бонусы</h2>
            {!user ? (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-small text-text-secondary">
                  Войдите, чтобы списать баллы со своей карты гостя.
                </p>
                <button
                  type="button"
                  onClick={() => setShowLoginModal(true)}
                  className="shrink-0 rounded-2xl bg-accent px-4 py-2.5 text-small font-semibold text-text-inverse hover:bg-accent-hover"
                >
                  Войти
                </button>
              </div>
            ) : loyaltyBalance > 0 ? (
              <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-bg-light px-4 py-3">
                <span>
                  <span className="block font-semibold text-text-primary">Списать бонусы</span>
                  <span className="text-small text-text-secondary">
                    Доступно {formatPrice(loyaltyBalance)}
                    {useLoyaltyPoints && loyaltyDiscount > 0 ? ` · спишем ${formatPrice(loyaltyDiscount)}` : ''}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={useLoyaltyPoints}
                  onChange={(e) => setUseLoyaltyPoints(e.target.checked)}
                  className="h-5 w-5 accent-on-dark"
                />
              </label>
            ) : (
              <p className="mt-3 text-small text-text-secondary">
                На карте гостя пока нет бонусов — они появятся после заказов.
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-text-primary">Контакты</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-small font-medium text-text-secondary">Имя</span>
                <input
                  className="w-full rounded-2xl border border-border bg-bg-light px-4 py-3 text-body text-text-primary outline-none focus:border-accent"
                  placeholder="Как к вам обращаться"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label className="block space-y-2">
                <span className="text-small font-medium text-text-secondary">Телефон</span>
                <input
                  className="w-full rounded-2xl border border-border bg-bg-light px-4 py-3 text-body text-text-primary outline-none focus:border-accent"
                  type="tel"
                  placeholder="+7 (999) 123-45-67"
                  value={phoneMask}
                  onChange={handlePhoneChange}
                  required
                />
              </label>
            </div>
            <label className="mt-4 block space-y-2">
              <span className="text-small font-medium text-text-secondary">Комментарий</span>
              <textarea
                className="w-full resize-none rounded-2xl border border-border bg-bg-light px-4 py-3 text-body text-text-primary outline-none focus:border-accent"
                rows={3}
                placeholder="Пожелания к заказу"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </label>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="space-y-4 rounded-3xl bg-bg-dark p-5 text-on-dark shadow-xl">
            <h2 className="text-lg font-bold">Итого</h2>
            <div className="space-y-3 text-small">
              <Row label="Блюда" value={formatPrice(total)} muted={promoDiscount > 0} />
              {selectedPromo && promoDiscount > 0 && (
                <Row label={`Акция «${selectedPromo.title}»`} value={`−${formatPrice(promoDiscount)}`} accent />
              )}
              {useLoyaltyPoints && loyaltyDiscount > 0 && (
                <Row label="Бонусы" value={`−${formatPrice(loyaltyDiscount)}`} accent />
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-small text-on-dark-muted">К оплате</span>
              <span className="text-2xl font-bold">{formatPrice(finalTotal)}</span>
            </div>

            {user && loyaltyBalance > 0 && (
              <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
                <span>
                  <span className="block font-medium">Списать бонусы</span>
                  <span className="text-caption text-on-dark-muted">Доступно {formatPrice(loyaltyBalance)}</span>
                </span>
                <input
                  type="checkbox"
                  checked={useLoyaltyPoints}
                  onChange={(e) => setUseLoyaltyPoints(e.target.checked)}
                  className="h-5 w-5 accent-accent"
                />
              </label>
            )}
            {!user && (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="w-full rounded-2xl bg-white/10 px-4 py-3 text-left"
              >
                <span className="block font-medium">Списать бонусы</span>
                <span className="text-caption text-on-dark-muted">Войдите, чтобы использовать баллы карты гостя</span>
              </button>
            )}

            <div>
              <p className="mb-2 text-caption text-on-dark-muted">Способ оплаты</p>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.filter((method) => method.id !== 'online' || onlineAvailable).map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    disabled={method.id === 'online' && useLoyaltyPoints}
                    onClick={() => setPaymentMethod(method.id)}
                    className={`rounded-2xl px-2 py-3 text-caption font-semibold transition-colors ${
                      paymentMethod === method.id
                        ? 'bg-on-dark text-bg-dark'
                        : 'bg-white/10 text-on-dark hover:bg-white/20'
                    }`}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || (paymentMethod === 'online' && (useLoyaltyPoints || finalTotal <= 0))}
              className="w-full rounded-2xl bg-on-dark py-4 text-body font-bold text-bg-dark hover:opacity-90 disabled:opacity-50"
            >
              {isSubmitting ? 'Отправка...' : `${paymentMethod === 'online' ? 'Оплатить' : 'Отправить'} · ${formatPrice(finalTotal)}`}
            </button>
            <p className="text-center text-caption text-on-dark-muted">
              Заявка сохранится в панели, даже если мессенджер недоступен
            </p>
          </div>
        </aside>
      </form>

      {showLoginModal && (
        <LoginModal
          onClose={() => {
            setShowLoginModal(false);
            refreshLoyalty();
          }}
        />
      )}
    </div>
  );
}

function Row({
  label,
  value,
  muted,
  accent,
}: {
  label: string;
  value: string;
  muted?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="min-w-0 break-words text-on-dark-muted">{label}</span>
      <span className={accent ? 'font-semibold' : muted ? 'text-on-dark-muted line-through' : 'font-medium'}>
        {value}
      </span>
    </div>
  );
}

function PromoChoice({
  active,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border-2 p-4 text-left transition-all ${
        active ? 'border-accent bg-accent/10 shadow-sm' : 'border-border hover:border-border-strong'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-text-primary">{title}</p>
        {active ? <span className="text-caption font-semibold text-accent">Выбрано</span> : null}
      </div>
      <p className={`mt-1 text-small ${active ?  'font-semibold text-on-dark' : 'text-text-secondary'}`}>{subtitle}</p>
      {active ? <p className="mt-2 text-caption text-text-muted">Нажмите, чтобы отменить</p> : null}
    </button>
  );
}

function CartItem({
  item,
}: {
  item: { menuItemId: number; name: string; price: number; qty: number; unit: string; image_url?: string };
}) {
  const { updateQty, removeItem } = useCart();

  return (
    <div className="flex gap-3 rounded-3xl border border-border bg-surface p-4 shadow-sm sm:gap-4 sm:p-5">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-bg-light sm:h-24 sm:w-24">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl opacity-40">🍽️</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-bold text-text-primary">{item.name}</h3>
            <p className="mt-1 text-small text-text-secondary">{formatPrice(item.price)} / шт</p>
          </div>
          <p className="shrink-0 font-bold text-text-primary">{formatPrice(item.price * item.qty)}</p>
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div className="inline-flex items-center rounded-full bg-bg-light p-1">
            <button
              type="button"
              onClick={() => updateQty(item.menuItemId, item.qty - 1)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold hover:bg-surface"
              aria-label="Уменьшить количество"
            >
              −
            </button>
            <span className="w-8 text-center font-semibold">{item.qty}</span>
            <button
              type="button"
              onClick={() => updateQty(item.menuItemId, item.qty + 1)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-lg font-bold text-text-inverse"
              aria-label="Увеличить количество"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() => removeItem(item.menuItemId)}
            className="text-small text-text-muted hover:text-error"
          >
            Удалить
          </button>
        </div>
      </div>
    </div>
  );
}
