# Новые фотографии вузов (МГУ, ВШЭ, СПбГУ, Иннополис, РУДН, МГИМО)

- Дата: 28 ноября 2026 г.
- Статус: Завершено и опубликовано на GitVerse Pages.
- Доступно: https://shchmirv.gitverse.site/postupish/ и https://shchmirv.gitverse.site/postupish/app/

## 1. Что изменилось и зачем

- 15 новых фотографий вузов (3 МГУ, 3 ВШЭ, 1 СПбГУ, 2 Иннополис, 3 РУДН, 3 МГИМО) сохранены в папке `universities-photos/` в корне проекта и в `public/images/campus/` для раздачи в сборке.
- Фотографии подключены во всех разделах с вузами:
  - Лендинг: `university-gallery.tsx` и финальная секция в `App.tsx`.
  - Выбор и дашборд «Мои вузы» (`universities.ts` — добавлены РУДН и МГИМО).
  - Витрина RAEX Топ-100 в «Возможностях» (`opportunities.tsx`) и детальные карточки вузов (`raex-universities.tsx`).
  - Обложки карточек в «Моих заявках» (`applications.tsx`) и карточка новости СПбГУ в `overview.css`.

## 2. Чем проверено

- Сборка TypeScript и Vite (`tsc -b && vite build --base=/postupish/`) без ошибок.
- Публикация в `https://gitverse.ru/shchmirv/postupish.git` (`89a9019`) и проверка доступности на GitVerse Pages.

## 3. Ограничения

- Фотографии размещены статически в `universities-photos/` и `public/images/campus/`.
