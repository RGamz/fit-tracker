# CrossFit Open Gym Tracker (PWA)

Автономное PWA-приложение в стиле **Swiss Brutalism** под 4-недельный Open Gym план (22.12.2026 – 17.01.2027) с правилом боли `0/10`, встроенным таймером и двусторонней синхронизацией с Google Таблицей.

## Состав архива
- `index.html` — полное PWA-приложение (уже подключены `manifest.json`, `icon.svg` и `sw.js`)
- `manifest.json` — манифест установки на Android / Samsung Galaxy S25 Ultra
- `sw.js` — Service Worker для офлайн-работы в зале (не блокирует запросы к Google Apps Script)
- `icon.svg` и `icon-512.png` — иконки приложения (включая PNG 512×512 для сборки APK через PWABuilder)
- `Code.gs` — копия скрипта Google Apps Script для вашей Google Таблицы (необязательно заливать в публичный репозиторий)

## Быстрый деплой на GitHub Pages
1. Создайте репозиторий на GitHub (например, `crossfit-tracker`).
2. Загрузите в корень репозитория файлы: `index.html`, `manifest.json`, `sw.js`, `icon.svg`, `icon-512.png`.
   *(Файл `Code.gs` хранится в Google Таблице; секретный `API_TOKEN` и URL скрипта в код не вшиваются.)*
3. В репозитории откройте **Settings → Pages → Build and deployment → Branch: `main` / `/ (root)` → Save**.
4. Через 1–2 минуты откройте ссылку `https://ВАШ_НИК.github.io/crossfit-tracker/` в **Chrome** на Galaxy S25 Ultra.
5. Нажмите меню **⋮ → Добавить на главный экран → Установить** (Android создаст полноценный WebAPK).
6. В приложении откройте вкладку **Синхр.**, введите URL веб-приложения (`/exec`) и ваш `API_TOKEN`, затем нажмите **PING** и **PULL**.

## Сборка отдельного APK (опционально)
Вставьте URL вашего GitHub Pages на [pwabuilder.com](https://www.pwabuilder.com/) → **Package For Stores → Android → Generate Package**. Положите файл `assetlinks.json` из скачанного архива в `.well-known/assetlinks.json` вашего репозитория, чтобы APK открывался без строки браузера.
