from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.menu.models import MenuItem
from apps.orders.models import Request
from apps.users.models import User


PHONE = '+79991234567'


@override_settings(DEBUG=False, SMS_OTP_BROWSER_DEMO=True)
class BrowserDemoTests(TestCase):
    def login(self, client):
        response = client.post('/api/auth/request-otp/', {'phone': PHONE}, format='json')
        self.assertEqual(response.data['status'], 'otp_demo')
        response = client.post('/api/auth/verify-otp/', {'phone': PHONE, 'otp_code': '000000'}, format='json')
        self.assertEqual(response.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access_token']}")
        return response.data['user']

    @patch('apps.auth.views.send_otp_sms')
    def test_browser_profile_and_qr_persist_without_exposing_existing_user(self, send_sms):
        existing = User.objects.create_user(phone=PHONE, name='Existing guest')
        browser = APIClient()
        profile = self.login(browser)
        self.assertNotEqual(profile['id'], existing.id)
        self.assertEqual(profile['phone'], PHONE)
        self.assertTrue(browser.cookies['verytasty_guest_browser']['httponly'])
        self.assertEqual(browser.patch('/api/auth/me/', {'name': 'Alice'}, format='json').status_code, 200)

        other_browser = APIClient()
        response = other_browser.post('/api/auth/verify-otp/', {'phone': PHONE, 'otp_code': '000000'}, format='json')
        self.assertEqual(response.status_code, 400)
        other_profile = self.login(other_browser)
        self.assertNotEqual(other_profile['id'], profile['id'])
        self.assertEqual(other_profile['name'], '')

        again = self.login(browser)
        self.assertEqual((again['id'], again['name']), (profile['id'], 'Alice'))
        qr = browser.get('/api/loyalty/qr-token/').data
        verification = browser.post('/api/loyalty/qr-verify/', {'token': qr['token']}, format='json')
        self.assertEqual(verification.status_code, 200)
        self.assertEqual((verification.data['user_id'], verification.data['phone']), (profile['id'], PHONE))
        send_sms.assert_not_called()

    def test_guest_checkout_uses_catalog_price_and_staff_can_see_order(self):
        dish = MenuItem.objects.create(name='Dish', slug='dish', price='125.50')
        request = {
            'guest_phone': PHONE, 'guest_name': 'Guest',
            'items': [{'menu_item': dish.id, 'qty': 2, 'price_snapshot': '1.00', 'name_snapshot': 'wrong'}],
        }
        client = APIClient()
        response = client.post('/api/orders/create/', request, format='json')
        self.assertEqual(response.status_code, 201)
        order = Request.objects.get(pk=response.data['id'])
        self.assertIsNone(order.user)
        self.assertEqual(response.data['total_preview'], '251.00')
        self.assertEqual(order.items.get().name_snapshot, 'Dish')
        self.assertEqual(client.get('/api/orders/').status_code, 401)

        client_user = self.login(APIClient())
        self.assertNotEqual(client_user['id'], None)
        password = __import__('secrets').token_urlsafe(24)
        get_user_model().objects.create_user(username='manager', password=password, is_staff=True)
        login = client.post('/api/admin-login/', {'username': 'manager', 'password': password}, format='json')
        self.assertEqual(login.status_code, 200)
        client.credentials(HTTP_X_ADMIN_TOKEN=login.data['access_token'])
        self.assertEqual(client.get('/api/orders/').data[0]['id'], order.id)
        result = client.patch(f'/api/orders/{order.id}/status/', {'status': 'CONFIRMED'}, format='json')
        self.assertEqual(result.status_code, 200)
