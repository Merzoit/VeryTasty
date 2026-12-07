from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.users.models import User

from .models import OTPSession
from .services import hash_otp


DEMO_PHONE = '+70000000000'
GUEST_PHONE = '+79991234567'


@override_settings(DEBUG=False, SMS_OTP_DEMO=True, SMS_OTP_DEMO_PHONE=DEMO_PHONE)
class DemoOtpTests(TestCase):
    def setUp(self):
        self.api = APIClient()

    def verify(self, phone, code='000000'):
        return self.api.post('/api/auth/verify-otp/', {'phone': phone, 'otp_code': code}, format='json')

    @patch('apps.auth.views.send_otp_sms')
    def test_demo_login_does_not_send_sms_or_allow_guest_data_changes(self, send_sms):
        response = self.api.post('/api/auth/request-otp/', {'phone': DEMO_PHONE}, format='json')
        self.assertEqual(response.data['status'], 'otp_demo')
        send_sms.assert_not_called()
        self.assertEqual(self.verify(DEMO_PHONE, '111111').status_code, 400)
        login = self.verify(DEMO_PHONE)
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data['user']['status'], 'demo')
        self.api.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access_token']}")
        self.assertEqual(self.api.get('/api/auth/me/').status_code, 200)
        self.assertEqual(self.api.patch('/api/auth/me/', {'name': 'Изменение'}, format='json').status_code, 403)
        self.assertEqual(self.api.post('/api/orders/create/', {}, format='json').status_code, 403)
        with override_settings(SMS_OTP_DEMO=False):
            self.assertEqual(self.api.get('/api/auth/me/').status_code, 401)

    @patch('apps.auth.views.send_otp_sms')
    @patch('apps.auth.services.generate_otp', return_value='123456')
    def test_demo_code_does_not_authenticate_normal_phone(self, generate_otp, send_sms):
        response = self.api.post('/api/auth/request-otp/', {'phone': GUEST_PHONE}, format='json')
        self.assertEqual(response.data['status'], 'otp_sent')
        generate_otp.assert_called_once()
        send_sms.assert_called_once_with(GUEST_PHONE, '123456')
        OTPSession.objects.filter(phone=GUEST_PHONE).update(otp_hash=hash_otp('000000'))
        self.assertEqual(self.verify(GUEST_PHONE).status_code, 400)
        self.assertFalse(User.objects.filter(phone=GUEST_PHONE).exists())

    def test_demo_login_cannot_take_over_existing_account(self):
        User.objects.create_user(phone=DEMO_PHONE, name='Existing guest', is_staff=True)
        self.api.post('/api/auth/request-otp/', {'phone': DEMO_PHONE}, format='json')
        self.assertEqual(self.verify(DEMO_PHONE).status_code, 400)
