const address = 'Московская область, Химки, Совхозная улица, 6';

export const restaurant = {
  address,
  shortAddress: 'Химки, Совхозная улица, 6',
  phone: '+7 (925) 353-40-05',
  phoneHref: 'tel:+79253534005',
  hours: 'Ежедневно с 10:00 до 22:00',
  mapHref: `https://yandex.ru/maps/?text=${encodeURIComponent(address)}`,
};

export const restaurantSocials = [
  { name: 'Telegram', href: 'https://t.me/Osobo_Vkusno', icon: 'telegram' },
  { name: 'WhatsApp', href: 'https://wa.me/79175704449', icon: 'whatsapp' },
  { name: 'ВКонтакте', href: 'https://vk.com/club239759042', icon: 'vk' },
  { name: 'Канал в Telegram', href: 'https://t.me/NA_UGLAHH', icon: 'telegram' },
] as const;
