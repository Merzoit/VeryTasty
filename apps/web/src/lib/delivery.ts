import { apiRequest } from './api-client';

export interface AddressSuggestion {
  value: string;
  suggestion_token: string;
}

export interface DeliveryQuote {
  address: string;
  address_token: string;
  available: boolean;
  fee: string | null;
  zone_name: string | null;
  message: string;
}

export function suggestDeliveryAddresses(query: string, signal?: AbortSignal) {
  return apiRequest<{ suggestions: AddressSuggestion[] }>('/orders/delivery/suggestions/', {
    method: 'POST', body: JSON.stringify({ query }), signal,
  });
}

export function quoteDeliveryAddress(suggestion_token: string, signal?: AbortSignal) {
  return apiRequest<DeliveryQuote>('/orders/delivery/quote/', {
    method: 'POST', body: JSON.stringify({ suggestion_token }), signal,
  });
}

export interface DeliveryZone {
  id: number;
  name: string;
  kind: 'locality' | 'district';
  fee: string;
  is_active: boolean;
}

function adminHeaders() {
  return { 'X-Admin-Token': localStorage.getItem('admin_access_token') || '' };
}

export function getDeliveryZones(admin = false) {
  return apiRequest<DeliveryZone[]>('/orders/delivery/zones/', {
    headers: admin ? adminHeaders() : {}, cache: 'no-store',
  });
}

export function saveDeliveryZone(zone: Omit<DeliveryZone, 'id'>, id?: number) {
  return apiRequest<DeliveryZone>(`/orders/delivery/zones/${id ? `${id}/` : ''}`, {
    method: id ? 'PATCH' : 'POST', headers: adminHeaders(), body: JSON.stringify(zone),
  });
}

export interface DeliverySettings {
  base_fee: string;
  free_from: string | null;
  tiers: { from_amount: string; fee: string }[];
}

export function getDeliverySettings() {
  return apiRequest<DeliverySettings>('/orders/delivery/settings/');
}

export function saveDeliverySettings(settings: DeliverySettings) {
  return apiRequest<DeliverySettings>('/orders/delivery/settings/', {
    method: 'PUT',
    headers: { 'X-Admin-Token': localStorage.getItem('admin_access_token') || '' },
    body: JSON.stringify(settings),
  });
}

export function deliveryFee(subtotal: number, settings: DeliverySettings) {
  if (settings.free_from !== null && subtotal >= Number(settings.free_from)) return 0;
  let fee = Number(settings.base_fee);
  for (const tier of settings.tiers) {
    if (subtotal < Number(tier.from_amount)) break;
    fee = Number(tier.fee);
  }
  return fee;
}
