'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/stores/toast-store';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { OtpVerifySchema } from '@/lib/validation';
import { formatPhone, normalizePhone } from '@/lib/utils';
import { updateUserProfile } from '@/lib/api-client';

interface LoginModalProps {
  onClose: () => void;
}

export function LoginModal({ onClose }: LoginModalProps) {
  const { login, requestOtp, refreshProfile } = useAuth();
  const { add: addToast } = useToast();

  const [step, setStep] = useState<'phone' | 'otp' | 'profile'>('phone');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [demoOtp, setDemoOtp] = useState(false);
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');

  const cleanPhone = () => normalizePhone(phone);

  const handleSendOtp = async () => {
    const normalized = cleanPhone();
    const digits = normalized.replace(/\D/g, '');

    if (digits.length !== 11 || !digits.startsWith('7')) {
      setPhoneError('Введите корректный номер телефона');
      return;
    }

    setPhoneError('');
    setIsLoading(true);
    try {
      const response = await requestOtp(normalized);
      setDemoOtp(response.status === 'otp_demo');
      setOtpCode('');
      setStep('otp');
      addToast({
        message: response.message,
        type: 'success',
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Ошибка отправки';
      addToast({
        message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const normalized = cleanPhone();
    const result = OtpVerifySchema.safeParse({ phone: normalized, otp_code: otpCode });
    if (!result.success) {
      addToast({
        message: result.error.errors[0]?.message || 'Введите код',
        type: 'error',
      });
      return;
    }

    setIsLoading(true);
    try {
      const { userCreated } = await login(normalized, otpCode);
      addToast({
        message: userCreated ? 'Аккаунт создан' : 'Вы успешно вошли в аккаунт',
        type: 'success',
      });
      if (userCreated) {
        setStep('profile');
      } else {
        onClose();
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Ошибка входа';
      addToast({
        message,
        type: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    setIsLoading(true);
    try {
      await updateUserProfile({
        name: name.trim(),
        birth_date: birthDate || null,
      });
      await refreshProfile();
      addToast({ message: 'Профиль сохранён', type: 'success' });
      onClose();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Ошибка сохранения';
      addToast({ message, type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const title =
    step === 'phone' ? 'Вход' : step === 'otp' ? 'Подтверждение' : 'Немного о себе';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onClick={step === 'profile' ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Вход в аккаунт"
    >
      <div
        className="my-auto w-full max-w-md rounded-3xl bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-h2 font-bold text-text-primary">{title}</h2>
            <button
              onClick={onClose}
              className="text-text-secondary hover:text-text-primary cursor-pointer"
              aria-label="Закрыть"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {step === 'phone' ? (
            <div className="space-y-4">
              <p className="text-body text-text-secondary">
                Введите номер телефона для получения кода подтверждения
              </p>

              <input
                type="tel"
                placeholder="+7 (999) 123-45-67"
                value={phone}
                onChange={(e) => {
                  setPhone(formatPhone(e.target.value));
                  if (phoneError) setPhoneError('');
                }}
                className={`w-full rounded-2xl border border-border bg-bg-light px-4 py-3 text-body text-text-primary placeholder-text-secondary focus:outline-none focus:ring-2 focus:ring-opacity-20 ${
                  phoneError
                    ? 'focus:border-error focus:ring-error'
                    : 'focus:border-accent'
                }`}
                aria-label="Номер телефона"
              />
              {phoneError && (
                <p className="text-small text-error">{phoneError}</p>
              )}

              <Button
                size="lg"
                className="w-full"
                disabled={isLoading}
                onClick={handleSendOtp}
              >
                {isLoading ? 'Отправка...' : 'Получить код'}
              </Button>

              <p className="text-caption text-text-secondary text-center">
                Если номера нет в базе, аккаунт создастся автоматически
              </p>
            </div>
          ) : step === 'otp' ? (
            <div className="space-y-4">
              <p className="text-body text-text-secondary">
                {demoOtp ? 'Для тестового входа введите 000000. SMS не требуется.' : `Введите код из SMS, отправленный на ${phone}`}
              </p>

              <input
                type="text"
                inputMode="numeric"
                placeholder="6 цифр"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-2xl border border-border bg-bg-light px-4 py-3 text-center text-h2 tracking-widest text-body text-text-primary placeholder-text-secondary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent focus:ring-opacity-20"
                maxLength={6}
                aria-label="Код подтверждения"
              />

              <div className="flex gap-3">
                <Button
                  variant="secondary"
                  size="lg"
                  className="flex-1"
                  onClick={() => setStep('phone')}
                  disabled={isLoading}
                >
                  Назад
                </Button>
                <Button
                  size="lg"
                  className="flex-1"
                  disabled={isLoading || otpCode.length !== 6}
                  onClick={handleVerifyOtp}
                >
                  {isLoading ? 'Проверка...' : 'Войти'}
                </Button>
              </div>

              <p className="text-caption text-text-secondary text-center">
                <button
                  onClick={handleSendOtp}
                  className="text-accent hover:underline cursor-pointer"
                  disabled={isLoading}
                >
                  {demoOtp ? 'Запросить код повторно' : 'Отправить код повторно'}
                </button>
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-body text-text-secondary">
                Заполните профиль — это можно сделать и позже
              </p>
              <Input
                label="Имя"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Как к вам обращаться"
              />
              <Input
                label="Дата рождения"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
              <Button
                size="lg"
                className="w-full"
                disabled={isLoading}
                onClick={handleSaveProfile}
              >
                {isLoading ? 'Сохранение...' : 'Сохранить'}
              </Button>
              <button
                type="button"
                className="w-full text-caption text-text-secondary hover:text-text-primary"
                onClick={onClose}
                disabled={isLoading}
              >
                Пропустить
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
