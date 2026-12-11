from django.urls import path

from . import views
from .delivery import delivery_settings

urlpatterns = [
    path('delivery/settings/', delivery_settings, name='delivery-settings'),
    path('', views.list_orders, name='order-list'),
    path('create/', views.create_order, name='order-create'),
    path('<int:pk>/', views.get_order, name='order-detail'),
    path('<int:pk>/status/', views.update_order_status, name='order-status'),
]
