from unittest.mock import patch
from decimal import Decimal
import time

from django.test import TestCase
from django.core import signing
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework.exceptions import ValidationError

from .models import DeliveryZone, Request, RequestItem
from .address_lookup import ADDRESS_SALT, SUGGESTION_SALT, AddressLookupUnavailable, read_confirmed_address
from .services import create_request
from .zones import resolve_delivery_zone
from .delivery import calculate_zone_fee


class DeliveryZoneApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.active = DeliveryZone.objects.create(name='Химки', fee='350.00', is_active=True)
        self.inactive = DeliveryZone.objects.create(name='Ховрино', kind='district', fee='200.00')

    def test_public_only_sees_active_zones_and_cannot_edit(self):
        response = self.client.get('/api/orders/delivery/zones/')
        self.assertEqual([zone['id'] for zone in response.data], [self.active.pk])
        self.assertEqual(self.client.post('/api/orders/delivery/zones/', {'name': 'Митино', 'fee': '200'}).status_code, 403)
        self.assertEqual(self.client.patch(f'/api/orders/delivery/zones/{self.active.pk}/', {'fee': '0'}).status_code, 403)

    @patch('apps.orders.zones.get_staff_admin', return_value=object())
    def test_admin_can_create_update_and_deactivate_zone(self, staff):
        self.assertEqual(len(self.client.get('/api/orders/delivery/zones/').data), 2)
        response = self.client.post('/api/orders/delivery/zones/', {'name': 'Митино', 'kind': 'district', 'fee': '0'}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertFalse(response.data['is_active'])
        response = self.client.patch(f'/api/orders/delivery/zones/{self.active.pk}/', {'is_active': False, 'fee': '400.00'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['fee'], '400.00')
        self.active.refresh_from_db()
        self.assertFalse(self.active.is_active)

    @patch('apps.orders.zones.get_staff_admin', return_value=object())
    def test_duplicate_names_and_invalid_fees_are_rejected(self, staff):
        for data in [
            {'name': ' химки ', 'fee': '350'},
            {'name': 'Митино', 'fee': '-1'},
            {'name': 'Митино', 'fee': 'NaN'},
            {'name': ' ', 'fee': '0'},
        ]:
            with self.subTest(data=data):
                self.assertEqual(self.client.post('/api/orders/delivery/zones/', data, format='json').status_code, 400)


KHIMKI = {'address': 'Московская обл, г Химки, ул Молодежная, д 2', 'region': '50', 'city': 'Химки', 'settlement': '', 'district': ''}


class DeliveryAddressTests(TestCase):
    def setUp(self):
        cache.clear()
        from apps.menu.models import MenuItem
        self.item = MenuItem.objects.create(name='Test', slug='test', price='1000.00')
        self.client = APIClient()
        self.zone = DeliveryZone.objects.create(name='Химки', fee='350.00', is_active=True)
        self.result = {'value': KHIMKI['address'], 'unrestricted_value': KHIMKI['address'], 'data': {
            'region_kladr_id': '5000000000000', 'city': 'Химки', 'house': '2',
        }}

    def quote(self, data):
        return self.client.post('/api/orders/delivery/quote/', {**data, 'items': [{'menu_item': self.item.pk, 'qty': 1}]}, format='json')

    @patch('apps.orders.address_lookup._suggest')
    def test_suggestion_and_selection_use_confirmed_provider_address(self, suggest):
        suggest.return_value = [self.result]
        response = self.client.post('/api/orders/delivery/suggestions/', {'query': 'Химки Молодежная 2'}, format='json')
        self.assertEqual(response.status_code, 200)
        token = response.data['suggestions'][0]['suggestion_token']
        response = self.quote({'suggestion_token': token})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['available'])
        self.assertEqual(response.data['fee'], '350.00')
        self.assertEqual(read_confirmed_address(response.data['address_token']), KHIMKI)
        self.assertEqual(suggest.call_args.args, (KHIMKI['address'], 1))

    @patch('apps.orders.address_lookup._suggest')
    def test_inactive_and_missing_zones_are_unavailable(self, suggest):
        suggest.return_value = [self.result]
        token = signing.dumps(KHIMKI['address'], salt=SUGGESTION_SALT)
        for action in ['inactive', 'missing']:
            if action == 'inactive': self.zone.is_active = False; self.zone.save()
            else: self.zone.delete()
            response = self.quote({'suggestion_token': token})
            self.assertEqual(response.status_code, 200)
            self.assertFalse(response.data['available'])
            self.assertIsNone(response.data['fee'])

    @patch('apps.orders.address_lookup._suggest')
    def test_incomplete_or_changed_address_is_not_accepted(self, suggest):
        token = signing.dumps(KHIMKI['address'], salt=SUGGESTION_SALT)
        for result in [{**self.result, 'data': {'city': 'Химки'}}, {**self.result, 'unrestricted_value': 'Другой дом'}]:
            suggest.return_value = [result]
            self.assertEqual(self.quote({'suggestion_token': token}).status_code, 400)

    @patch('apps.orders.address_lookup._suggest', side_effect=AddressLookupUnavailable)
    def test_service_failure_is_distinct_from_unserved_zone(self, suggest):
        response = self.client.post('/api/orders/delivery/suggestions/', {'query': 'Химки'}, format='json')
        self.assertEqual(response.status_code, 503)
        self.assertNotIn('не доставляем', str(response.data))

    def test_tampered_and_expired_tokens_are_rejected(self):
        token = signing.dumps(KHIMKI, salt=ADDRESS_SALT)
        with self.assertRaises(ValidationError): read_confirmed_address(token + 'x')
        with patch('django.core.signing.time.time', return_value=time.time() + 1801):
            with self.assertRaises(ValidationError): read_confirmed_address(token)
        self.assertEqual(self.quote({'suggestion_token': 'fake'}).status_code, 400)

    def test_moscow_district_is_not_confused_with_city_or_street(self):
        DeliveryZone.objects.create(name='Ховрино', kind='district', fee='200.00', is_active=True)
        self.assertEqual(resolve_delivery_zone({'region': '77', 'district': 'ХОВРИНО'}).fee, Decimal('200'))
        self.assertIsNone(resolve_delivery_zone({'region': '77', 'district': 'Митино', 'address': 'улица Ховрино'}))
        self.assertIsNone(resolve_delivery_zone({**KHIMKI, 'region': '69'}))
        with self.assertRaises(ValidationError): resolve_delivery_zone({'region': '77', 'city': 'Москва'})

    def test_inactive_specific_settlement_cannot_use_active_parent_city(self):
        DeliveryZone.objects.create(name='Подрезково', fee='100.00', is_active=False)
        self.assertIsNone(resolve_delivery_zone({**KHIMKI, 'settlement': 'Подрезково'}))


class DeliveryOrderTests(TestCase):
    def setUp(self):
        from apps.menu.models import MenuItem
        self.item = MenuItem.objects.create(name='Тест', slug='test', price='1000.00')
        self.zone = DeliveryZone.objects.create(name='Химки', fee='350.00', is_active=True)
        self.token = signing.dumps(KHIMKI, salt=ADDRESS_SALT)

    def order(self, **kwargs):
        data = dict(user=None, items_data=[{'menu_item': self.item.pk, 'qty': 1}], fulfillment='delivery',
                    delivery_address=KHIMKI['address'], delivery_address_token=self.token, expected_delivery_fee='350.00')
        data.update(kwargs)
        return create_request(**data)

    @patch('apps.notifications.max_orders.enqueue_order')
    def test_order_uses_authoritative_fee_and_saves_zone_snapshot(self, enqueue):
        order = self.order()
        self.assertEqual(order.total_preview, Decimal('1350.00'))
        self.assertEqual(order.delivery_fee, Decimal('350.00'))
        self.assertEqual(order.delivery_zone_name, 'Химки')
        enqueue.assert_called_once()

    @patch('apps.notifications.max_orders.enqueue_order')
    def test_changed_fee_inactive_zone_and_tampered_address_roll_back_order(self, enqueue):
        for fields in [dict(expected_delivery_fee='1'), dict(delivery_address='Тверь'), dict(delivery_address_token='fake')]:
            with self.assertRaises(ValidationError): self.order(**fields)
        self.zone.is_active = False; self.zone.save()
        with self.assertRaises(ValidationError): self.order()
        self.assertEqual(Request.objects.count(), 0)
        self.assertEqual(RequestItem.objects.count(), 0)
        enqueue.assert_not_called()

    @patch('apps.notifications.max_orders.enqueue_order')
    def test_zero_fee_and_pickup_are_supported(self, enqueue):
        self.zone.fee = 0; self.zone.save()
        order = self.order(expected_delivery_fee='0.00')
        self.assertEqual(order.total_preview, Decimal('1000.00'))
        self.zone.is_active = False; self.zone.save()
        order = self.order(fulfillment='pickup', delivery_address='', delivery_address_token='', expected_delivery_fee='0.00')
        self.assertEqual(order.delivery_fee, 0)
        self.assertEqual(order.delivery_zone_name, '')


class ZoneTierTests(TestCase):
    order = DeliveryOrderTests.order

    def setUp(self):
        DeliveryOrderTests.setUp(self)
        cache.clear()
        self.zone.tiers = [{'from_amount': '0.00', 'fee': '250.00'}, {'from_amount': '1000.00', 'fee': '150.00'}, {'from_amount': '2000.00', 'fee': '100.00'}]
        self.zone.free_from = Decimal('2500.00')
        self.zone.save()
        self.client = APIClient()

    def test_exact_boundaries_and_zone_independence(self):
        for subtotal, fee in [('0', '250'), ('999.99', '250'), ('1000', '150'), ('1999.99', '150'), ('2000', '100'), ('2500', '0')]:
            with self.subTest(subtotal=subtotal):
                self.assertEqual(calculate_zone_fee(self.zone, Decimal(subtotal)), Decimal(fee))
        other = DeliveryZone.objects.create(name='Митино', kind='district', fee='700', is_active=True)
        self.assertEqual(calculate_zone_fee(other, Decimal('5000')), Decimal('700'))

    @patch('apps.notifications.max_orders.enqueue_order')
    @patch('apps.orders.address_lookup._suggest')
    def test_reprice_confirmed_address_without_geocoder_and_match_order(self, suggest, enqueue):
        data = {'address_token': self.token, 'items': [{'menu_item': self.item.pk, 'qty': 1, 'price_snapshot': '1'}], 'subtotal': '1'}
        response = self.client.post('/api/orders/delivery/quote/', data, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['subtotal'], '1000.00')
        self.assertEqual(response.data['fee'], '150.00')
        self.assertEqual(response.data['address_token'], self.token)
        suggest.assert_not_called()
        order = self.order(expected_delivery_fee='150.00')
        self.assertEqual(order.total_preview, Decimal('1150.00'))
        data['items'][0]['qty'] = 3
        response = self.client.post('/api/orders/delivery/quote/', data, format='json')
        self.assertEqual(response.data['fee'], '0.00')

    @patch('apps.notifications.max_orders.enqueue_order')
    def test_promotion_changes_tier_and_stale_price_is_rejected(self, enqueue):
        from apps.promotions.models import Promotion
        from django.utils import timezone
        from datetime import timedelta
        promo = Promotion.objects.create(title='Test', promotion_type='percent', discount_value=10, status='active', start_at=timezone.now()-timedelta(days=1), end_at=timezone.now()+timedelta(days=1))
        data = {'address_token': self.token, 'items': [{'menu_item': self.item.pk, 'qty': 1}], 'promotion_id': promo.pk}
        response = self.client.post('/api/orders/delivery/quote/', data, format='json')
        self.assertEqual(response.data['subtotal'], '900.00')
        self.assertEqual(response.data['fee'], '250.00')
        with self.assertRaises(ValidationError): self.order(promotion_id=promo.pk, expected_delivery_fee='150.00')
        self.assertEqual(Request.objects.count(), 0)
        order = self.order(promotion_id=promo.pk, expected_delivery_fee='250.00')
        self.assertEqual(order.total_preview, Decimal('1150.00'))

    @patch('apps.orders.zones.get_staff_admin', return_value=object())
    def test_invalid_ranges_and_threshold_edits_are_rejected(self, staff):
        url = f'/api/orders/delivery/zones/{self.zone.pk}/'
        invalid = [
            {'tiers': [{'from_amount': '1', 'fee': '10'}]},
            {'tiers': [{'from_amount': '0', 'fee': '10'}, {'from_amount': '0', 'fee': '20'}]},
            {'tiers': [{'from_amount': '0', 'fee': '-1'}]},
            {'free_from': '1000'},
        ]
        for data in invalid:
            self.assertEqual(self.client.patch(url, data, format='json').status_code, 400)
        response = self.client.patch(url, {'tiers': [], 'free_from': None}, format='json')
        self.assertEqual(response.status_code, 200)
        self.zone.refresh_from_db()
        self.assertEqual(calculate_zone_fee(self.zone, Decimal('1000')), Decimal('350'))
