from django.urls import path

from . import views
from .delivery import delivery_settings

urlpatterns = [
    path('delivery/settings/', delivery_settings, name='delivery-settings'),
    path('', views.list_orders, name='order-list'),
    path('create/', views.create_order, name='order-create'),
    path('payment/options/', views.payment_options, name='order-payment-options'),
    path('payment/<uuid:checkout_key>/', views.payment_status, name='order-payment-status'),
    path('payment/yookassa/webhook/', views.yookassa_webhook, name='order-yookassa-webhook'),
    path('<int:pk>/', views.get_order, name='order-detail'),
    path('<int:pk>/status/', views.update_order_status, name='order-status'),
]
