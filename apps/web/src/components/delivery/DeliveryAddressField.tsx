'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AddressSuggestion, DeliveryCart, DeliveryQuote, quoteDeliveryAddress, suggestDeliveryAddresses } from '@/lib/delivery';
import { formatPrice } from '@/lib/utils';

export default function DeliveryAddressField({ value, quote, cart, recalculating = false, onChange, onQuoteChange }: {
  value: string;
  quote: DeliveryQuote | null;
  cart: DeliveryCart;
  recalculating?: boolean;
  onChange: (value: string) => void;
  onQuoteChange: (value: DeliveryQuote | null) => void;
}) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [retry, setRetry] = useState(0);
  const selection = useRef(quote?.address || '');
  const quoteRequest = useRef<AbortController | null>(null);
  const version = useRef(0);
  const listId = useId();

  useEffect(() => {
    setSuggestions([]); setSearched(false);
    if (value.trim().length < 3 || selection.current === value) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = window.setTimeout(async () => {
      try {
        const result = await suggestDeliveryAddresses(value.trim(), controller.signal);
        if (!controller.signal.aborted) { setSuggestions(result.suggestions); setSearched(true); }
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Не удалось найти адрес.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [value, retry]);

  useEffect(() => () => { version.current += 1; quoteRequest.current?.abort(); }, []);

  const select = async (item: AddressSuggestion) => {
    const current = ++version.current;
    quoteRequest.current?.abort();
    const controller = new AbortController(); quoteRequest.current = controller;
    selection.current = item.value; onChange(item.value); onQuoteChange(null);
    setSuggestions([]); setChecking(true); setLoading(false); setSearched(false); setError('');
    try {
      const result = await quoteDeliveryAddress({ suggestion_token: item.suggestion_token, ...cart }, controller.signal);
      if (current !== version.current || controller.signal.aborted) return;
      selection.current = result.address; onChange(result.address); onQuoteChange({ ...result, cart_key: JSON.stringify(cart) });
    } catch (error) {
      if (current === version.current && !controller.signal.aborted) setError(error instanceof Error ? error.message : 'Не удалось проверить доставку.');
    } finally { if (current === version.current) setChecking(false); }
  };

  return (
    <div className="space-y-3">
      <label className="block text-text-primary">Адрес доставки
        <input required autoComplete="off" value={value} maxLength={300} placeholder="Город, улица и номер дома" aria-describedby={`${listId}-status`} aria-controls={suggestions.length ? listId : undefined}
          onKeyDown={(event) => { if (event.key === 'Enter' && !quote) { event.preventDefault(); if (suggestions.length === 1) void select(suggestions[0]); } }}
          onChange={(event) => {
            version.current += 1; quoteRequest.current?.abort(); selection.current = '';
            onChange(event.target.value); onQuoteChange(null); setChecking(false); setError(''); setSuggestions([]);
          }}
          className="mt-2 w-full rounded-2xl border border-border bg-bg-light px-4 py-3 text-text-primary" />
      </label>
      {suggestions.length > 0 && <ul id={listId} aria-label="Варианты адреса" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {suggestions.map((item) => <li key={item.suggestion_token}><button type="button" className="w-full px-4 py-3 text-left text-text-primary hover:bg-bg-light focus:bg-bg-light" onClick={() => void select(item)}>{item.value}</button></li>)}
      </ul>}
      <div id={`${listId}-status`} aria-live="polite" className="text-sm">
        {loading || checking || recalculating ? <p className="text-text-secondary">{recalculating ? 'Пересчитываем доставку…' : checking ? 'Проверяем зону доставки…' : 'Ищем адрес…'}</p>
          : error ? <p role="alert" className="text-error">{error}</p>
          : quote ? quote.available ? <p className="text-success">{quote.zone_name}: {Number(quote.fee) === 0 ? 'доставка бесплатно' : `доставка ${formatPrice(Number(quote.fee))}`}</p> : <p className="text-error">{quote.message}</p>
          : <p className="text-text-secondary">{searched ? 'Адрес не найден. Уточните город, улицу и дом.' : 'Выберите точный адрес из подсказок, чтобы узнать стоимость доставки.'}</p>}
      </div>
      {value.trim().length >= 3 && !loading && !checking && <button type="button" className="text-sm text-accent underline" onClick={() => {
        version.current += 1; quoteRequest.current?.abort(); selection.current = ''; onQuoteChange(null); setRetry((n) => n + 1);
      }}>Проверить адрес ещё раз</button>}
      <p className="text-xs text-text-secondary">Подсказки адресов — DaData. Квартиру, подъезд и домофон можно указать в комментарии к заказу.</p>
    </div>
  );
}
