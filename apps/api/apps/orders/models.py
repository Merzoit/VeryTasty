import unicodedata

from django.db import models


class DeliveryZone(models.Model):
    KIND_CHOICES = [('locality', 'Город / населённый пункт'), ('district', 'Район Москвы')]
    name = models.CharField('Название', max_length=120)
    name_key = models.CharField(max_length=180, editable=False)
    kind = models.CharField('Тип', max_length=10, choices=KIND_CHOICES, default='locality')
    fee = models.DecimalField('Стоимость доставки', max_digits=10, decimal_places=2)
    tiers = models.JSONField('Тарифы по сумме корзины', default=list, blank=True, db_default=[])
    free_from = models.DecimalField('Бесплатно от', max_digits=10, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField('Доставка доступна', default=False)

    class Meta:
        ordering = ['name', 'pk']
        constraints = [
            models.UniqueConstraint(fields=['name_key', 'kind'], name='delivery_zone_name_kind_unique'),
            models.CheckConstraint(condition=models.Q(fee__gte=0), name='delivery_zone_fee_nonnegative'),
        ]

    def __str__(self):
        return self.name

    @staticmethod
    def normalize_name(name):
        return ' '.join(unicodedata.normalize('NFKC', name).casefold().replace('ё', 'е').split())

    def save(self, *args, **kwargs):
        self.name_key = self.normalize_name(self.name)
        super().save(*args, **kwargs)


class Request(models.Model):
    """Guest order/request."""

    STATUS_NEW = 'NEW'
    STATUS_CONFIRMED = 'CONFIRMED'
    STATUS_PREPARING = 'PREPARING'
    STATUS_READY = 'READY'
    STATUS_COMPLETED = 'COMPLETED'
    STATUS_CANCELLED = 'CANCELLED'

    STATUS_CHOICES = [
        (STATUS_NEW, 'Новая'),
        (STATUS_CONFIRMED, 'Подтверждена'),
        (STATUS_PREPARING, 'Готовится'),
        (STATUS_READY, 'Готова'),
        (STATUS_COMPLETED, 'Завершена'),
        (STATUS_CANCELLED, 'Отменена'),
    ]

    user = models.ForeignKey(
        'users.User',
        on_delete=models.PROTECT,
        verbose_name='Гость',
        related_name='requests',
        null=True,
        blank=True,
    )
    status = models.CharField('Статус', max_length=20, choices=STATUS_CHOICES, default=STATUS_NEW)
    total_preview = models.DecimalField('Итого (предварительно)', max_digits=10, decimal_places=2, default=0)
    comment = models.TextField('Комментарий', blank=True, default='')
    channel = models.CharField('Канал', max_length=50, default='web')
    fulfillment = models.CharField(max_length=10, default='pickup')
    delivery_address = models.CharField(max_length=500, blank=True, default='')
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    delivery_zone_name = models.CharField(max_length=120, blank=True, default='', db_default='')
    created_at = models.DateTimeField('Дата создания', auto_now_add=True)
    updated_at = models.DateTimeField('Дата изменения', auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Заявка'
        verbose_name_plural = 'Заявки'

    def __str__(self):
        return f'Заявка #{self.id} — {self.user or "Гость"}'


class RequestItem(models.Model):
    """Item in a guest request."""

    request = models.ForeignKey(
        'Request',
        on_delete=models.PROTECT,
        verbose_name='Заявка',
        related_name='items',
    )
    menu_item = models.ForeignKey(
        'menu.MenuItem',
        on_delete=models.SET_NULL,
        verbose_name='Блюдо',
        null=True,
        blank=True,
    )
    name_snapshot = models.CharField('Название (снимок)', max_length=200)
    price_snapshot = models.DecimalField('Цена (снимок)', max_digits=10, decimal_places=2)
    qty = models.PositiveIntegerField('Количество', default=1)

    class Meta:
        verbose_name = 'Позиция заявки'
        verbose_name_plural = 'Позиции заявки'

    def __str__(self):
        return f'#{self.id} — {self.name_snapshot} × {self.qty}'


class DeliverySettings(models.Model):
    base_fee = models.DecimalField(max_digits=10, decimal_places=2, default=500)
    free_from = models.DecimalField(max_digits=10, decimal_places=2, default=2500, null=True, blank=True)
    tiers = models.JSONField(default=list, blank=True)
