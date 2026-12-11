# Работа с проектом

Репозиторий: https://github.com/Merzoit/VeryTasty, основная ветка `main`.
Локальная папка: `V:\Case\VeryTasty-main`. Сервер: `/opt/verytasty`.
Исходники сверены с работающим сайтом 11 декабря 2026 года.

## Локальный запуск

Нужны Python 3.12+ и Node.js 22 с npm. Из корня проекта:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements/base.txt
npm --prefix apps/web ci
.\.venv\Scripts\python.exe apps/api/manage.py migrate
.\.venv\Scripts\python.exe apps/api/manage.py runserver 127.0.0.1:8000
```

Во втором терминале: `npm --prefix apps/web run dev`. Открыть http://localhost:3000.
Локальный API использует отдельную SQLite-базу `apps/api/db.sqlite3` и локальные файлы.
Рабочие данные и фотографии с сервера не копировались: меню сначала пустое.
Локального администратора создать командой
`.\.venv\Scripts\python.exe apps/api/manage.py createsuperuser`.
Для данных использовать локальную Django-админку на http://127.0.0.1:8000/admin/.

Секреты MAX и рабочей БД не нужны для локального запуска.
Не задавать production-переменные MAX при локальных проверках.
Тестовые SMS работают в локальном деморежиме.

## Проверки

```powershell
.\tools\check.ps1 -Build
git diff --check
git diff
```

Скрипт проверяет Django, соответствие миграций моделям, существующие тесты
авторизации, TypeScript и, с `-Build`, production-сборку Next.js.
Изменённые сценарии заказов, акций и MAX дополнительно проверять локально.

## Публикация

1. Начать с актуального `main`: `git pull --ff-only` при чистой рабочей папке.
2. Внести изменения локально, выполнить проверки, проверить итоговый diff.
3. Создать коммит и отправить на GitHub. Для отдельных задач использовать ветки.
4. Загружать исходники конкретного проверенного SHA. После создания папки `releases`:
   `git archive --format=tar.gz -o releases/source.tar.gz HEAD`.
5. На сервере взять `/opt/verytasty/web-release.lock`, сохранить исходники и `.next`,
   собрать релиз отдельно и проверить на временном порту. Сборка использует
   `NEXT_PUBLIC_API_URL=/api`, `INTERNAL_API_URL=http://127.0.0.1:8000/api`,
   один worker и `NODE_OPTIONS=--max-old-space-size=384` из-за ограничения памяти.
6. Перед миграциями проверить план и сохранить БД. После переключения проверить HTTPS,
   API, оформление заказа, статику и службы. При ошибке вернуть предыдущие исходники
   и сборку; откат схемы БД требует отдельного решения по плану миграций.
7. Сверить файлы с тем же SHA, сохранить SHA в `/opt/verytasty/DEPLOYED_COMMIT`.
   Срочные серверные исправления сразу переносить в локальную копию и GitHub.

Production-конфигурация остаётся в `/etc/verytasty/*.env`; база и медиа — вне Git.
Публичный сертификат MAX хранится в `infra/max-ca.pem`, рабочая копия —
`/usr/local/share/verytasty/max-ca.pem`. Нельзя возвращать его в закрытую папку
`/etc/verytasty`: пользователь службы не сможет прочитать сертификат.
У таймера MAX обязательно `AccuracySec=1s`, иначе запуск может задерживаться до минуты.

`infra/bootstrap-max.sh` устанавливает первоначальную интеграцию MAX;
`infra/max-release.tgz` содержит только файлы MAX. Это не универсальный релиз сайта.
Старые `DEPLOYMENT.md`, `FINAL-DEPLOY.md`, `setup-server.sh` и `deploy-complete.sh`
относятся к прежней схеме установки и не используются на текущем сервере.

## Сохранённые наработки

До синхронизации: `.sync-backups/local-before-sync-20261211.zip`.
Не опубликованные на сервере файлы оплаты: `.sync-backups/undeployed/`,
а также история ветки `codex/max-notifications`. Перед возвратом в рабочую версию
их нужно доработать и проверить отдельно. Резервные папки исключены из Git.
