from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('promotions', '0001_initial')]
    operations = [
        migrations.AlterField(
            model_name='promotion', name='promotion_type',
            field=models.CharField(max_length=20, verbose_name='Тип', choices=[
                ('percent', 'Процентная скидка'), ('fixed', 'Фиксированная скидка'),
                ('code', 'Промокод'), ('advert', 'Рекламная'),
            ]),
        ),
        migrations.AlterField(
            model_name='promotion', name='discount_value',
            field=models.DecimalField(max_digits=6, decimal_places=2, verbose_name='Значение скидки', null=True, blank=True),
        ),
        migrations.AlterField(
            model_name='promotion', name='start_at',
            field=models.DateTimeField(verbose_name='Начало', null=True, blank=True),
        ),
        migrations.AlterField(
            model_name='promotion', name='end_at',
            field=models.DateTimeField(verbose_name='Окончание', null=True, blank=True),
        ),
    ]
