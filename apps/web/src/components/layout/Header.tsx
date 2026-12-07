'use client';

import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/stores/cart-store';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';
import { LoginModal } from '@/components/ui/LoginModal';
import { restaurant } from '@/lib/restaurant';
import { RestaurantSocialLinks } from '@/components/layout/RestaurantSocialLinks';

/**
 * Навигационные ссылки для десктопа
 */
const navLinks = [
  { href: '/menu', label: 'Меню' },
  { href: '/promo', label: 'Акции' },
  { href: '/club', label: 'Клуб гостей' },
  { href: '/orders', label: 'Заказы' },
  { href: '/contacts', label: 'Контакты' },
];

/**
 * Компонент шапки сайта
 * Содержит логотип, навигацию, переключатель темы, корзину и кнопку входа
 */
export function Header() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [cartReady, setCartReady] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  
  // Получаем items напрямую
  const items = useCart((state) => state.items);
  
  // Вычисляем itemCount и total напрямую из items
  const itemCount = useMemo(() => {
    return items.reduce((sum, item) => sum + item.qty, 0);
  }, [items]);
  
  const total = useMemo(() => {
    return items.reduce((sum, item) => sum + item.price * item.qty, 0);
  }, [items]);

  useEffect(() => {
    setCartReady(true);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 80);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const formattedTotal = new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 0,
  }).format(total);

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 bg-bg-light/95 backdrop-blur-sm transition-shadow duration-200',
          isScrolled && 'shadow-lg'
        )}
      >
        <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:min-h-20 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2.5">
            <Image
              src="/brand/osobo-vkusno-symbol.png"
              alt=""
              width={40}
              height={40}
              className="shrink-0 rounded-xl bg-white grayscale"
              unoptimized
            />
            <span className="truncate text-lg font-bold text-text-primary sm:text-xl">
              Особо Вкусно
            </span>
          </Link>

          <nav className="hidden min-w-0 flex-1 items-center justify-end gap-5 xl:gap-7 lg:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'whitespace-nowrap text-small font-medium transition-colors duration-150 hover:text-accent',
                  pathname === link.href ? 'text-accent' : 'text-text-primary'
                )}
              >
                {link.label}
              </Link>
            ))}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 cursor-pointer rounded-lg hover:bg-bg-dark hover:bg-opacity-10 transition-colors"
              aria-label="Сменить тему"
            >
              {theme === 'light' ? (
                <svg className="w-5 h-5 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              )}
            </button>

            {/* Корзина — показываем всегда когда есть товары */}
            {cartReady && itemCount > 0 && (
              <Link
                href="/checkout"
                className="flex items-center gap-2 rounded-full bg-accent px-3 py-2 text-small font-semibold text-text-inverse shadow-md hover:bg-accent-hover"
              >
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-black/15 px-1">
                  {itemCount}
                </span>
                <span>{formattedTotal}</span>
              </Link>
            )}

            {/* Auth Button */}
            {user ? (
              <div className="relative group">
                <button className="flex items-center gap-2 text-small font-medium text-text-primary hover:text-accent transition-colors cursor-pointer">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="hidden lg:inline">{user.name || 'Профиль'}</span>
                </button>
                <div className="absolute right-0 top-full mt-2 bg-surface rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 min-w-[200px] border border-border">
                  <div className="p-2 space-y-1">
                    <Link
                      href="/profile"
                      className="block px-4 py-2.5 rounded-lg text-small hover:bg-bg-light transition-colors"
                    >
                      Профиль
                    </Link>
                    <Link
                      href="/orders"
                      className="block px-4 py-2.5 rounded-lg text-small hover:bg-bg-light transition-colors"
                    >
                      Мои заказы
                    </Link>
                    <Link
                      href="/club"
                      className="block px-4 py-2.5 rounded-lg text-small hover:bg-bg-light transition-colors"
                    >
                      Карта гостя
                    </Link>
                    <button
                      onClick={() => logout()}
                      className="w-full text-left px-4 py-2.5 rounded-lg text-small hover:bg-bg-light transition-colors cursor-pointer text-error"
                    >
                      Выйти
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowLoginModal(true)}
                className="bg-accent text-text-inverse px-5 py-2.5 rounded-lg font-semibold text-small hover:bg-accent-hover transition-colors shadow-md hover:shadow-lg"
              >
                Войти
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 lg:hidden">
            {cartReady && itemCount > 0 && (
              <Link
                href="/checkout"
                className="flex items-center gap-1.5 rounded-full bg-accent px-3 py-2 text-small font-semibold text-text-inverse"
              >
                <span>{itemCount}</span>
                <span className="hidden sm:inline">{formattedTotal}</span>
              </Link>
            )}
            <button
              className="rounded-lg p-2 hover:bg-bg-dark/10"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Открыть меню"
              aria-expanded={isMobileMenuOpen}
            >
              <svg className="h-6 w-6 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <div
            className="absolute right-0 top-0 h-full w-[min(20rem,100%)] overflow-y-auto bg-bg-light shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <span className="font-bold text-h3 text-text-primary">Меню</span>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 cursor-pointer rounded-lg hover:bg-bg-dark hover:bg-opacity-10 transition-colors"
                  aria-label="Закрыть меню"
                >
                  <svg className="w-6 h-6 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <nav className="flex flex-col p-4 space-y-2">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'px-4 py-3 rounded-lg text-body font-medium transition-colors duration-150 hover:bg-bg-dark hover:text-on-dark',
                    pathname === link.href && 'bg-accent text-text-inverse'
                  )}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              ))}

              {/* Корзина в мобильном меню */}
              {itemCount > 0 && (
                <Link
                  href="/checkout"
                  className="flex items-center justify-between px-4 py-3 rounded-lg bg-accent text-text-inverse font-semibold"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <span>Корзина</span>
                  <span className="text-small">
                    {itemCount} · {formattedTotal}
                  </span>
                </Link>
              )}

              <div className="border-t border-border mt-2 pt-2 space-y-2">
                {/* Theme Toggle в мобильном меню */}
                <button
                  onClick={toggleTheme}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg text-body hover:bg-bg-dark hover:text-on-dark transition-colors"
                >
                  <span>{theme === 'light' ? '🌙 Тёмная тема' : '☀️ Светлая тема'}</span>
                </button>

                {user ? (
                  <>
                    <Link
                      href="/profile"
                      className="px-4 py-3 rounded-lg text-body hover:bg-bg-dark hover:text-on-dark transition-colors"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Профиль
                    </Link>
                    <Link
                      href="/orders"
                      className="px-4 py-3 rounded-lg text-body hover:bg-bg-dark hover:text-on-dark transition-colors"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Мои заказы
                    </Link>
                    <Link
                      href="/club"
                      className="px-4 py-3 rounded-lg text-body hover:bg-bg-dark hover:text-on-dark transition-colors"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      Карта гостя
                    </Link>
                    <button
                      onClick={() => {
                        logout();
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 rounded-lg text-body hover:bg-bg-dark hover:text-on-dark transition-colors text-error cursor-pointer"
                    >
                      Выйти
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setShowLoginModal(true);
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-3 rounded-lg bg-accent text-text-inverse font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
                  >
                    Войти
                  </button>
                )}
              </div>
            </nav>
          </div>
        </div>
      )}

      {/* Login Modal */}
      {showLoginModal && (
        <LoginModal onClose={() => setShowLoginModal(false)} />
      )}
    </>
  );
}

/**
 * Футер сайта
 * Содержит навигацию, контакты и юридическую информацию
 */
export function Footer() {
  return (
    <footer className="bg-bg-dark text-on-dark mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 md:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-12">
          <div>
            <span className="font-bold text-h3">Особо Вкусно</span>
            <p className="text-small text-on-dark-muted mt-3 leading-relaxed">
              С огня — к вашему столу. Современная кухня и лучшие ингредиенты.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-small mb-4 uppercase tracking-wider">Навигация</h4>
            <ul className="space-y-3">
              <li>
                <Link href="/menu" className="text-small text-on-dark-muted hover:text-on-dark transition-colors">
                  Меню
                </Link>
              </li>
              <li>
                <Link href="/promo" className="text-small text-on-dark-muted hover:text-on-dark transition-colors">
                  Акции
                </Link>
              </li>
              <li>
                <Link href="/club" className="text-small text-on-dark-muted hover:text-on-dark transition-colors">
                  Клуб гостей
                </Link>
              </li>
              <li>
                <Link href="/contacts" className="text-small text-on-dark-muted hover:text-on-dark transition-colors">
                  Контакты
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-small mb-4 uppercase tracking-wider">Контакты</h4>
            <ul className="space-y-3 text-small text-on-dark-muted">
              <li>
                <a href={restaurant.mapHref} className="hover:text-on-dark transition-colors">
                  {restaurant.address}
                </a>
              </li>
              <li>
                <a href={restaurant.phoneHref} className="hover:text-on-dark transition-colors">
                  {restaurant.phone}
                </a>
              </li>
              <li>{restaurant.hours}</li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-small mb-4 uppercase tracking-wider">Документы</h4>
            <ul className="space-y-3">
              <li>
                <Link href="/privacy" className="text-small text-on-dark-muted hover:text-on-dark transition-colors">
                  Политика конфиденциальности
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-small text-on-dark-muted hover:text-on-dark transition-colors">
                  Пользовательское соглашение
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 grid gap-6 border-t border-white/10 pt-7 lg:grid-cols-2">
          <div>
            <h4 className="mb-3 text-sm font-semibold">Мы в соцсетях</h4>
            <RestaurantSocialLinks className="flex flex-wrap gap-2 text-on-dark" />
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold">Скачать приложение</h4>
            <div className="flex flex-wrap gap-2">
              <Link href="/app-download" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-on-dark px-4 font-semibold text-bg-dark hover:underline">
                <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 16v-3a7 7 0 1 1 14 0v3H5ZM7.5 7 6 4m10.5 3L18 4M9 12h.01M15 12h.01" />
                </svg>
                Android
              </Link>
              <Link href="/app-download" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-on-dark px-4 font-semibold text-bg-dark hover:underline">
                <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M16.5 2c.2 1.4-.5 2.8-1.3 3.7-.8.9-2 1.6-3.3 1.5-.2-1.2.5-2.6 1.3-3.4.9-.9 2.2-1.6 3.3-1.8ZM20 16.4c-.5 1.2-.8 1.7-1.4 2.7-.9 1.3-2.1 2.8-3.6 2.8-1.3 0-1.7-.8-3.2-.8s-2 .8-3.3.8c-1.5 0-2.6-1.4-3.5-2.7C2.6 15.6 2.2 11.6 3.7 9.4 4.7 7.9 6.3 7 7.8 7c1.4 0 2.4.8 3.7.8 1.2 0 2-.8 3.7-.8 1.4 0 2.8.8 3.8 1.9-3.4 1.9-2.9 6.6 1 7.5Z" />
                </svg>
                iOS
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white border-opacity-10 mt-10 pt-8 text-center">
          <p className="text-small text-on-dark-muted">
            © {new Date().getFullYear()} Особо Вкусно. Все права защищены.
          </p>
        </div>
      </div>
    </footer>
  );
}
