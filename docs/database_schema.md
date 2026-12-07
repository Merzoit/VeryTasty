# Архитектура базы данных — Особо Вкусно

## Обзор

**Тип СУБД:** PostgreSQL  
**ORM:** Django ORM  
**Количество приложений:** 8  
**Пользовательских таблиц:** 14  

---

## ER-диаграмма (схема связей)

```
┌──────────────────┐
│   users_user     │
│──────────────────│
│ id (PK)          │
│ phone (UNIQUE)   │
│ name             │
│ status           │
│ password         │
│ is_staff         │
│ created_at       │
└───────┬──────────┘
        │
        ├────────────────────────────────────────────────────────┐
        │                                                        │
        ▼                                                        ▼
┌──────────────────┐                              ┌──────────────────────┐
│  auth_staffuser  │                              │ loyalty_loyaltyaccount│
│──────────────────│                              │──────────────────────│
│ id (PK)          │                              │ user (PK, FK → users)│
│ login (UNIQUE)   │                              │ balance_cached        │
│ password_hash    │                              │ status                │
│ role             │                              │ created_at            │
│ status           │                              └──────────┬───────────┘
│ created_at       │                                         │
└──────────────────┘                                         │
        │                                                    │
        │ (created_by)                                       │ (1:1)
        ▼                                                    │
┌──────────────────────┐                                     │
│loyalty_loyaltytrans. │                                     │
│──────────────────────│                                     │
│ id (PK)              │                                     │
│ user (FK → users)    │                                     │
│ account (FK → loy.)  │◄────────────────────────────────────┘
│ type                 │
│ amount               │
│ idempotency_key (U)  │
│ created_by (FK → st) │
│ created_at           │
└──────────────────────┘

┌──────────────────┐         ┌──────────────────────┐
│ menu_category    │         │  promotions_promotion │
│──────────────────│         │───────────────────────│
│ id (PK)          │         │ id (PK)               │
│ name             │         │ title                 │
│ slug (UNIQUE)    │         │ description           │
│ image            │         │ image_url             │
│ sort_order       │         │ promotion_type        │
│ is_active        │         │ discount_value        │
│ created_at       │         │ start_at              │
└────────┬─────────┘         │ end_at                │
         │                   │ status                │
         │ (M:N)             └──────────┬────────────┘
         │                               │
         ▼                               │
┌──────────────────┐                     │
│ menu_menuitem    │                     │
│──────────────────│                     │
│ id (PK)          │                     │
│ name             │                     │
│ slug (UNIQUE)    │                     │
│ description      │                     │
│ image_url        │                     │
│ price            │                     │
│ quantity         │                     │
│ unit             │                     │
│ is_active        │                     │
│ stop_list        │                     │
│ categories (M:N) │                     │
└────────┬─────────┘                     │
         │                               │
         │ (FK, SET_NULL)                │ (1:N)
         ▼                               │
┌──────────────────┐                     │
│ orders_request   │                     │
│──────────────────│                     │
│ id (PK)          │                     │
│ user (FK → users)│                     │
│ status           │                     │
│ total_preview    │                     │
│ comment          │                     │
│ channel          │                     │
│ created_at       │                     │
└────────┬─────────┘                     │
         │                              ┌▼──────────────┐
         │ (1:N)                        │promotions_    │
         ▼                              │  promocode     │
┌────────────────────┐                  │────────────────│
│ orders_requestitem │                  │ id (PK)        │
│────────────────────│                  │ code (UNIQUE)  │
│ id (PK)            │                  │ promotion (FK) │
│ request (FK)       │                  │ max_uses       │
│ menu_item (FK)     │                  │ used_count     │
│ name_snapshot      │                  │ expires_at     │
│ price_snapshot     │                  └────────────────┘
│ qty                │
└────────────────────┘

┌──────────────────────┐
│ notifications_device │
│──────────────────────│
│ id (PK)              │
│ user (FK → users)    │
│ platform             │
│ push_token           │
│ enabled              │
│ updated_at           │
└──────────────────────┘

┌──────────────────────┐
│notifications_outbox  │
│──────────────────────│
│ id (PK)              │
│ type                 │
│ aggregate_id         │
│ payload_json (JSON)  │
│ status               │
│ attempts             │
│ next_attempt_at      │
│ created_at           │
└──────────────────────┘

┌──────────────────────┐
│ notifications_audit  │
│──────────────────────│
│ id (PK)              │
│ actor_type           │
│ actor_id             │
│ action               │
│ entity_type          │
│ entity_id            │
│ payload_json (JSON)  │
│ created_at           │
└──────────────────────┘
```

---

## Подробное описание таблиц

### 1. Пользователи и аутентификация

#### `users_user` — Профиль гостя

Основная таблица пользователей системы.

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `phone` | CharField(200) | **UNIQUE**, NOT NULL | Номер телефона |
| `name` | CharField(200) | default='' | Имя гостя |
| `status` | CharField(50) | default='active' | Статус аккаунта |
| `marketing_consent` | BooleanField | default=False | Согласие на маркетинг |
| `created_at` | DateTimeField | auto_now_add | Дата создания |
| `updated_at` | DateTimeField | auto_now | Последнее обновление |
| `is_staff` | BooleanField | default=False | Флаг сотрудника |
| `is_active` | BooleanField | default=True | Активен ли аккаунт |
| `password` | CharField(128) | NOT NULL | Хеш пароля |

**Связи:**
- 1:1 с `loyalty_loyaltyaccount`
- 1:N с `auth_refreshtoken`, `orders_request`, `notifications_device`
- 1:N с `loyalty_loyaltytransaction` (PROTECT)

---

#### `auth_staffuser` — Сотрудник ресторана

Таблица для сотрудников с доступом к админ-панели.

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `login` | CharField(100) | **UNIQUE**, NOT NULL | Логин сотрудника |
| `password_hash` | CharField(255) | NOT NULL | Хеш пароля |
| `role` | CharField(20) | Choices: owner, manager, staff | Роль |
| `status` | CharField(50) | default='active' | Статус |
| `created_at` | DateTimeField | auto_now_add | Дата создания |
| `updated_at` | DateTimeField | auto_now | Последнее обновление |

**Связи:**
- 1:N с `loyalty_loyaltytransaction.created_by` (SET_NULL)

---

#### `auth_otpsession` — Сессия OTP-верификации

Временные сессии для проверки номера телефона через SMS.

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `phone` | CharField(20) | NOT NULL | Номер телефона |
| `otp_hash` | CharField(255) | NOT NULL | Хеш OTP-кода |
| `attempts` | PositiveIntegerField | default=0 | Количество попыток |
| `max_attempts` | PositiveIntegerField | default=5 | Макс. попыток |
| `is_verified` | BooleanField | default=False | Проверен ли |
| `created_at` | DateTimeField | auto_now_add | Создана |
| `expires_at` | DateTimeField | NOT NULL | Истекает |

---

#### `auth_refreshtoken` — Refresh-токены

Хранение refresh-токенов для авторизации.

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `user` | FK → users_user | **CASCADE**, related_name='refresh_tokens' | Пользователь |
| `token_hash` | CharField(255) | **db_index** | Хеш токена |
| `device_info` | TextField | default='' | Информация об устройстве |
| `is_revoked` | BooleanField | default=False | Отозван |
| `created_at` | DateTimeField | auto_now_add | Создан |
| `expires_at` | DateTimeField | NOT NULL | Истекает |

---

### 2. Меню

#### `menu_category` — Категории блюд

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `name` | CharField(200) | NOT NULL | Название категории |
| `slug` | SlugField(200) | **UNIQUE** | Техническое название |
| `image` | ImageField | upload_to='categories/' | Фото категории |
| `sort_order` | PositiveIntegerField | default=0 | Порядок сортировки |
| `is_active` | BooleanField | default=True | Активна |
| `created_at` | DateTimeField | auto_now_add | Создана |
| `updated_at` | DateTimeField | auto_now | Обновлена |

**Связи:**
- M:N с `menu_menuitem` через поле `categories`

---

#### `menu_menuitem` — Позиции меню

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `name` | CharField(200) | NOT NULL | Название блюда |
| `slug` | SlugField(200) | **UNIQUE** | Техническое название |
| `description` | TextField | default='' | Описание |
| `image_url` | URLField | default='' | Ссылка на фото |
| `unit` | CharField(50) | default='шт.' | Единица измерения |
| `quantity` | DecimalField(10,2) | default=1 | Количество |
| `price` | DecimalField(10,2) | NOT NULL | Цена |
| `is_active` | BooleanField | default=True | Активно |
| `stop_list` | BooleanField | default=False | Стоп-лист |
| `created_at` | DateTimeField | auto_now_add | Создано |
| `updated_at` | DateTimeField | auto_now | Обновлено |
| `categories` | M2M → category | blank=True | Категории |

**Связи:**
- M:N с `menu_category`
- 1:N с `orders_requestitem.menu_item` (SET_NULL)

---

### 3. Заказы

#### `orders_request` — Заявки (заказы) гостей

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `user` | FK → users_user | **PROTECT** | Гость |
| `status` | CharField(20) | default='NEW' | Статус заказа |
| `total_preview` | DecimalField(10,2) | default=0 | Предварительная сумма |
| `comment` | TextField | default='' | Комментарий |
| `channel` | CharField(50) | default='web' | Канал заказа |
| `created_at` | DateTimeField | auto_now_add | Создана |
| `updated_at` | DateTimeField | auto_now | Обновлено |

**Статусы:** `NEW`, `CONFIRMED`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED`

**Связи:**
- FK к `users_user` (PROTECT)
- 1:N с `orders_requestitem`

---

#### `orders_requestitem` — Позиции заказа

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `request` | FK → orders_request | **PROTECT** | Заказ |
| `menu_item` | FK → menu_menuitem | **SET_NULL** | Позиция меню |
| `name_snapshot` | CharField(200) | NOT NULL | Название на момент заказа |
| `price_snapshot` | DecimalField(10,2) | NOT NULL | Цена на момент заказа |
| `qty` | PositiveIntegerField | default=1 | Количество |

**Связи:**
- FK к `orders_request` (PROTECT)
- FK к `menu_menuitem` (SET_NULL) — сохраняет заказ при удалении блюда из меню

---

### 4. Лояльность

#### `loyalty_loyaltyaccount` — Баланс лояльности

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `user` | OneToOneField → users_user | **CASCADE**, related_name='loyalty_account' | Пользователь |
| `balance_cached` | DecimalField(10,2) | default=0, positive_validator | Баланс |
| `status` | CharField(50) | default='active' | Статус счёта |
| `created_at` | DateTimeField | auto_now_add | Создан |
| `updated_at` | DateTimeField | auto_now | Обновлено |

**Валидатор:** `positive_decimal_validator` — не допускает отрицательный баланс

**Связи:**
- 1:1 с `users_user`
- 1:N с `loyalty_loyaltytransaction`

---

#### `loyalty_loyaltytransaction` — Транзакции лояльности (бухгалтерия)

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `user` | FK → users_user | **PROTECT** | Пользователь |
| `account` | FK → loyaltyaccount | **CASCADE** | Счёт |
| `type` | CharField(20) | Choices: earn, spend, bonus, refund | Тип транзакции |
| `amount` | DecimalField(10,2) | NOT NULL | Сумма |
| `reference_type` | CharField(50) | default='' | Тип ссылки |
| `reference_id` | CharField(100) | default='' | ID ссылки |
| `idempotency_key` | CharField(100) | **UNIQUE**, **db_index** | Ключ идемпотентности |
| `created_by` | FK → staffuser | **SET_NULL** | Сотрудник |
| `comment` | TextField | default='' | Комментарий |
| `created_at` | DateTimeField | auto_now_add | Создана |

**Связи:**
- FK к `users_user` (PROTECT)
- FK к `loyalty_loyaltyaccount` (CASCADE)
- FK к `auth_staffuser` (SET_NULL)

---

### 5. Акции

#### `promotions_promotion` — Акции

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `title` | CharField(200) | NOT NULL | Название акции |
| `description` | TextField | default='' | Описание |
| `image_url` | URLField | default='' | Ссылка на фото |
| `promotion_type` | CharField(20) | Choices: percent, fixed, code | Тип скидки |
| `discount_value` | DecimalField(6,2) | NOT NULL | Значение скидки |
| `start_at` | DateTimeField | NOT NULL | Начало |
| `end_at` | DateTimeField | NOT NULL | Окончание |
| `status` | CharField(20) | default='draft' | Статус |
| `audience_type` | CharField(20) | default='all' | Аудитория |
| `created_at` | DateTimeField | auto_now_add | Создана |
| `updated_at` | DateTimeField | auto_now | Обновлено |

**Типы акций:** `percent` (процент), `fixed` (фиксированная), `code` (промокод)  
**Статусы:** `active`, `draft`, `ended`  
**Аудитория:** `guest` (гости), `new` (новые), `all` (все)

**Связи:**
- 1:N с `promotions_promocode`

---

#### `promotions_promocode` — Промокоды

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `code` | CharField(50) | **UNIQUE** | Код скидки |
| `promotion` | FK → promotion | **CASCADE**, related_name='promo_codes' | Акция |
| `max_uses` | PositiveIntegerField | blank=True | Макс. использований |
| `used_count` | PositiveIntegerField | default=0 | Использовано |
| `expires_at` | DateTimeField | blank=True | Истекает |
| `created_at` | DateTimeField | auto_now_add | Создан |

**Связи:**
- FK к `promotions_promotion` (CASCADE)

---

### 6. Уведомления

#### `notifications_device` — Устройства для push-уведомлений

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `user` | FK → users_user | **CASCADE** | Пользователь |
| `platform` | CharField(20) | NOT NULL | Платформа |
| `push_token` | CharField(500) | NOT NULL | Токен push |
| `enabled` | BooleanField | default=True | Включены |
| `updated_at` | DateTimeField | auto_now | Обновлено |

---

#### `notifications_outboxevent` — Outbox Pattern (очереть событий)

Шаблон Outbox для надёжной доставки событий.

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `type` | CharField(100) | NOT NULL | Тип события |
| `aggregate_id` | CharField(100) | NOT NULL | ID агрегата |
| `payload_json` | JSONField | default=dict | Данные события |
| `status` | CharField(20) | default='pending' | Статус отправки |
| `attempts` | PositiveIntegerField | default=0 | Попытки |
| `next_attempt_at` | DateTimeField | blank=True | След. попытка |
| `created_at` | DateTimeField | auto_now_add | Создано |
| `updated_at` | DateTimeField | auto_now | Обновлено |

---

#### `notifications_auditlog` — Аудит действий сотрудников

| Поле | Тип | Ограничения | Описание |
|------|-----|-------------|----------|
| `id` | BigAutoField | PK | Идентификатор |
| `actor_type` | CharField(20) | NOT NULL | Тип актора |
| `actor_id` | PositiveIntegerField | NOT NULL | ID актора |
| `action` | CharField(100) | NOT NULL | Действие |
| `entity_type` | CharField(100) | NOT NULL | Тип сущности |
| `entity_id` | PositiveIntegerField | NOT NULL | ID сущности |
| `payload_json` | JSONField | default=dict | Данные |
| `created_at` | DateTimeField | auto_now_add | Создан |

---

## Индексы и ограничения

| Таблица | Поле | Тип |
|---------|------|-----|
| `users_user` | `phone` | **UNIQUE** |
| `auth_staffuser` | `login` | **UNIQUE** |
| `auth_refreshtoken` | `token_hash` | **db_index** |
| `menu_category` | `slug` | **UNIQUE** |
| `menu_menuitem` | `slug` | **UNIQUE** |
| `promotions_promocode` | `code` | **UNIQUE** |
| `loyalty_loyaltyaccount` | `user` | **OneToOne** |
| `loyalty_loyaltytransaction` | `idempotency_key` | **UNIQUE + db_index** |

---

## Стратегии защиты данных

### CASCADE Delete
- `auth_refreshtoken.user` — при удалении пользователя удаляются токены
- `loyalty_loyaltyaccount.user` — при удалении пользователя удаляется счёт
- `loyalty_loyaltytransaction.account` — при удалении счёта удаляются транзакции
- `notifications_device.user` — при удалении пользователя удаляются устройства
- `promotions_promocode.promotion` — при удалении акции удаляются промокоды

### PROTECT
- `orders_request.user` — нельзя удалить пользователя с заказами
- `orders_requestitem.request` — нельзя удалить заказ с позициями
- `orders_requestitem.menu_item` — **SET_NULL** — сохраняет заказ при удалении блюда
- `loyalty_loyaltytransaction.user` — нельзя удалить пользователя с транзакциями

### SET_NULL
- `loyalty_loyaltytransaction.created_by` — сохраняет ссылку на сотрудника при удалении
- `orders_requestitem.menu_item` — сохраняет данные заказа при удалении блюда

---

## Пустые приложения (без таблиц)

| Приложение | Назначение |
|------------|-----------|
| `analytics` | Аналитика (модели не реализованы) |
| `admin_panel` | Админ-панель (модели не реализованы) |
| `audit` | Аудит (использует `notifications_auditlog`) |
| `integrations` | Интеграции (модели не реализованы) |

---

## Диаграмма связей (текстовая)

```
users_user (1)
├── (1:1) loyalty_loyaltyaccount ── (N) loyalty_loyaltytransaction
│                                       └── (SET_NULL) auth_staffuser
├── (N) auth_refreshtoken
├── (N) orders_request ── (N) orders_requestitem ── (SET_NULL) menu_menuitem
│   └── (PROTECT)
├── (N) notifications_device
│
auth_staffuser (1) ── (N) loyalty_loyaltytransaction (created_by)

menu_category (1) ── (M:N) menu_menuitem

promotions_promotion (1) ── (N) promotions_promocode
```

---

## Примечания

1. **Идемпотентность транзакций:** Поле `idempotency_key` в `loyalty_loyaltytransaction` предотвращает двойные начисления/списание бонусов.

2. **Snapshots в заказах:** Поля `name_snapshot` и `price_snapshot` в `orders_requestitem` сохраняют актуальные данные заказа даже при изменении меню.

3. **Outbox Pattern:** Таблица `notifications_outboxevent` используется для надёжной доставки событий через паттерн Outbox.

4. **Безопасность:** Пароли хранятся в хешированном виде, OTP-коды также хешируются.

5. **Мягкое удаление:** Промежуточные таблицы (ManyToMany) используют `blank=True` для гибкого управления.
