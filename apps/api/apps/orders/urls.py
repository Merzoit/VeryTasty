from django.urls import path

from . import views
from .delivery import delivery_settings
from .zones import delivery_zones, update_delivery_zone, address_suggestions, quote_delivery

urlpatterns = [
    path('delivery/suggestions/', address_suggestions, name='delivery-address-suggestions'),
    path('delivery/quote/', quote_delivery, name='delivery-quote'),
    path('delivery/zones/', delivery_zones, name='delivery-zones'),
    path('delivery/zones/<int:pk>/', update_delivery_zone, name='delivery-zone-update'),
    path('delivery/settings/', delivery_settings, name='delivery-settings'),
    path('', views.list_orders, name='order-list'),
    path('create/', views.create_order, name='order-create'),
    path('<int:pk>/', views.get_order, name='order-detail'),
    path('<int:pk>/status/', views.update_order_status, name='order-status'),
]
