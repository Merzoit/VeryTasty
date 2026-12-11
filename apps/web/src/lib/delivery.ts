import { apiRequest } from './api-client';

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
