from django.utils.text import slugify
from rest_framework import serializers

from .models import Category, MenuItem


def unique_slug(model, name, instance=None):
    base = slugify(name, allow_unicode=True) or 'item'
    slug = base
    index = 1
    queryset = model.objects.all()
    if instance is not None and instance.pk:
        queryset = queryset.exclude(pk=instance.pk)
    while queryset.filter(slug=slug).exists():
        index += 1
        slug = f'{base}-{index}'
    return slug


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'image', 'sort_order', 'is_active']
        read_only_fields = ['slug']

    def create(self, validated_data):
        validated_data['slug'] = unique_slug(Category, validated_data.get('name', ''))
        return super().create(validated_data)


class MenuItemSerializer(serializers.ModelSerializer):
    categories = CategorySerializer(many=True, read_only=True)
    category_ids = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        many=True,
        source='categories',
        write_only=True,
        required=False,
    )

    class Meta:
        model = MenuItem
        fields = [
            'id', 'name', 'slug', 'description', 'image_url',
            'unit', 'quantity', 'price', 'is_active', 'stop_list',
            'categories', 'category_ids',
        ]
        read_only_fields = ['slug']

    def to_internal_value(self, data):
        data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'price' in data and data['price'] not in (None, ''):
            try:
                data['price'] = float(data['price'])
            except (ValueError, TypeError):
                pass
        if 'quantity' in data and data['quantity'] not in (None, ''):
            try:
                data['quantity'] = float(data['quantity'])
            except (ValueError, TypeError):
                pass
        data.pop('slug', None)
        return super().to_internal_value(data)

    def create(self, validated_data):
        categories = validated_data.pop('categories', [])
        validated_data['slug'] = unique_slug(MenuItem, validated_data.get('name', ''))
        item = MenuItem.objects.create(**validated_data)
        if categories:
            item.categories.set(categories)
        return item

    def update(self, instance, validated_data):
        categories = validated_data.pop('categories', None)
        if 'name' in validated_data and validated_data['name'] != instance.name:
            instance.slug = unique_slug(MenuItem, validated_data['name'], instance)
        instance = super().update(instance, validated_data)
        if categories is not None:
            instance.categories.set(categories)
        return instance
