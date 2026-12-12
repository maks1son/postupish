<div align="center">

<img src="public/brand/postupish-original.png" alt="Поступишь" width="180" />

# Поступишь

**Веб-платформа для планирования поступления школьников 9–11 классов: каталог олимпиад РСОШ и вузов RAEX-100, личный календарь сезона, трекинг заявок, портфолио с OCR-распознаванием дипломов и проверка льгот БВИ.**

[![Live — Лендинг](https://img.shields.io/badge/GitHub%20Pages-%D0%9B%D0%B5%D0%BD%D0%B4%D0%B8%D0%BD%D0%B3-e04f3d?style=for-the-badge&logo=githubpages&logoColor=white)](https://maks1son.github.io/postupish/)
[![Live — Приложение](https://img.shields.io/badge/GitHub%20Pages-%D0%9E%D1%82%D0%BA%D1%80%D1%8B%D1%82%D1%8C%20%D0%BF%D1%80%D0%B8%D0%BB%D0%BE%D0%B6%D0%B5%D0%BD%D0%B8%D0%B5-171717?style=for-the-badge&logo=react&logoColor=white)](https://maks1son.github.io/postupish/app/)
[![CI & Pages](https://github.com/maks1son/postupish/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/maks1son/postupish/actions/workflows/deploy-pages.yml)
[![Tests](https://img.shields.io/badge/tests-80%20passed-2ea44f?style=flat-square)](server/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=171717)](package.json)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?style=flat-square&logo=vite&logoColor=white)](vite.config.ts)
[![License: MIT](https://img.shields.io/badge/License-MIT-f5f5f3?style=flat-square)](LICENSE)

[Открыть лендинг](https://maks1son.github.io/postupish/) · [Открыть веб-приложение](https://maks1son.github.io/postupish/app/) · [Паспорт проекта](konkurs/PASPORT.md) · [Бизнес-модель](konkurs/BIZNES.md) · [Архитектура биллинга](docs/BILLING_ARCHITECTURE.md)

</div>

---

## О проекте

Условия олимпиад, перечни РСОШ, сроки отборочных и заключительных этапов, а также правила учёта льгот (БВИ и 100 баллов ЕГЭ) разбросаны по десяткам сайтов организаторов и приёмных комиссий. Школьнику приходится вручную собирать дедлайны, проверять первоисточники и помнить, на какие этапы он уже зарегистрирован.

**«Поступишь»** объединяет весь маршрут поступления в едином русскоязычном интерфейсе:

- **Лендинг (`/`)** — презентация продукта, интерактивная витрина кампусов ведущих вузов, ключевые сценарии, FAQ и прямой переход в рабочее пространство.
- **Веб-приложение (`/app/`)** — персональный кабинет школьника без обязательной регистрации (данные хранятся локально в `localStorage` и `IndexedDB`), работающий на компьютере и мобильных экранах от 390 px.

---

## Скриншоты интерфейса

| Лендинг | Первый вход (онбординг) | Обзор и «Мой сезон» |
| :---: | :---: | :---: |
| ![Лендинг](konkurs/media/01-landing.png) | ![Онбординг](konkurs/media/02-onboarding.png) | ![Обзор](konkurs/media/03-overview.png) |

| Каталог возможностей | Карточка олимпиады с источником | Календарь сезона |
| :---: | :---: | :---: |
| ![Каталог](konkurs/media/04-catalog.png) | ![Карточка олимпиады](konkurs/media/05-opportunity.png) | ![Календарь](konkurs/media/06-calendar.png) |

| Мои заявки | Портфолио и сканы дипломов | Документы |
| :---: | :---: | :---: |
| ![Заявки](konkurs/media/07-applications.png) | ![Портфолио](konkurs/media/08-portfolio.png) | ![Документы](konkurs/media/09-documents.png) |

---

## Ключевые возможности

### 1. Обзор и «Мой сезон»
- Дашборд ближайших действий: обратный отсчёт до ближайшего этапа без вымышленных часов окончания, доступные регистрации, сохранённые интересы и сводка активных олимпиад (`2×2` сетка с активным этапом).
- Редакционные карточки новостей из официальных календарей с прямыми ссылками на первоисточники.

### 2. Каталог возможностей, олимпиад РСОШ и вузов RAEX-100
- **55+ позиций** (олимпиады Перечня РСОШ, конкурсы, образовательные программы «Сириуса» и направления) с фильтрами по предметам, сортировкой, поиском и переключением вида.
- Витрина **вузов RAEX-100** с фотографиями кампусов (`public/images/campus/`), выбором целевых университетов и проверкой источников.
- Строгое разделение общих сроков организатора и личного статуса участия школьника.

### 3. Календарь
- Единый календарь этапов регистрации, отборочных и заключительных туров для выбранных олимпиад.
- Адаптивная мобильная вёрстка, проверенная на ширине `390 px`.

### 4. Мои заявки и достоверный трекинг статусов
- Карточки отслеживаемых олимпиад с разделением этапов («создание кабинета», «подача заявки», «подтверждённая регистрация», «допуск в финал», «результаты»).
- **Строгая политика достоверности:** при отсутствии подтверждения статус никогда не рисуется «как факт».
- **Серверный модуль Gmail OAuth (`server/`)** — парсинг писем организаторов (НИУ ВШЭ «Высшая проба», СПбГУ, «Ломоносов» МГУ, НТО, Политехническая) с проверкой отправителя и DMARC.
- **Браузерное расширение Manifest V3 (`extension/`)** — локальные парсеры личных кабинетов организаторов (ВШЭ, СПбГУ, Ломоносов, НТО, ИТМО, Изумруд, Росатом, Политех, ЕСР).

### 5. Портфолио, PDF-превью и OCR-распознавание дипломов
- Загрузка дипломов, грамот и сертификатов (PDF и изображения) с клиентским рендерингом через **PDF.js (WASM)** и кэшированием в **IndexedDB**.
- Автоматическое распознавание полей диплома в браузере с помощью **Tesseract.js (WASM)**.
- Модальное окно достижений с расчётом потенциальных льгот (БВИ / 100 баллов / доп. баллы ИД) по проверенным правилам Перечня РСОШ 2026 и вузов.

### 6. Документы, профиль и «Поступишь+»
- Раздел «Документы» для хранения чек-листов и материалов к подаче.
- Личный профиль школьника (класс, регион, интересы, целевые вузы, аватар) и интерактивный предпросмотр подписки **«Поступишь+»** (`497 ₽/мес`, без автосписаний в MVP, с серверной архитектурой интеграции ЮKassa v3 в `server/yookassa-service.ts`).

---

## Технологический стек

| Слой | Технологии |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4, Radix UI, Lucide Icons, Motion |
| **PDF & OCR (Client)** | `pdfjs-dist` (WASM worker), `tesseract.js` + `tesseract.js-core`, IndexedDB |
| **Backend (Optional)** | Node.js 24 (native TypeScript strip-types), Gmail OAuth 2.0, YooKassa API v3, Web Gateway |
| **Browser Extension** | Chrome Extension Manifest V3 (`extension/`) |
| **Testing** | `node:test` — **80 модульных и интеграционных автотестов** |
| **Deploy / CI** | GitHub Actions → GitHub Pages (`maks1son.github.io/postupish/`), Docker, Railway, Render |

---

## Структура репозитория

```text
postupish/
├── .github/workflows/       # CI и автодеплой на GitHub Pages
├── src/
│   ├── main.tsx             # Маршрутизация /, /app/, /concept/ с учётом BASE_URL
│   ├── App.tsx              # Лендинг (секции, фотолента вузов, FAQ, CTA → /app/)
│   ├── lib/                 # sitePath(), dev-mode, утилиты
│   ├── styles/              # Модульные стили лендинга и всех разделов приложения
│   └── components/
│       ├── ui/              # Hero, BrandLogo, TiltedGrid, BorderTraceButton и др.
│       ├── landing/         # Галерея университетов и превью продукта
│       ├── concept/         # Страница концепции (/concept/)
│       └── product/         # Весь функционал /app/: обзор, каталог, РСОШ, RAEX,
│                            # календарь, заявки, портфолио + OCR, профиль, Поступишь+
├── server/                  # Node.js сервисы: Gmail OAuth, парсеры писем, YooKassa,
│                            # web-gateway и 80 автотестов (*.test.ts)
├── extension/               # Chrome-расширение (Manifest V3) для трекинга кабинетов
├── public/                  # Логотип, шрифты, фото кампусов, иллюстрации и источники
├── deploy/                  # Dockerfile, entrypoint.sh и гайды для Railway / VPS
├── docs/                    # Архитектура биллинга (BILLING_ARCHITECTURE.md)
├── konkurs/                 # Паспорт, бизнес-модель, скриншоты, критерии и дневник этапов
├── scripts/                 # project.sh, install-local-service.py, konkurs.py
└── render.yaml              # Конфигурация статического хостинга Render
```

---

## Быстрый старт

Требования: **Node.js 22.12+ / 24+** и **pnpm 10+**.

```bash
# 1. Клонировать репозиторий
git clone https://github.com/maks1son/postupish.git
cd postupish

# 2. Установить зависимости
pnpm install

# 3. Запустить локальный сервер разработки
pnpm dev
```

После запуска откройте:
- **Лендинг:** `http://127.0.0.1:5173/`
- **Веб-приложение:** `http://127.0.0.1:5173/app/`

### Полезные команды

```bash
pnpm test          # Запуск всех 80 автотестов (Gmail, парсеры, тайминг, биллинг, gateway)
pnpm build         # Проверка типов TypeScript (клиент + сервер) и production-сборка в dist/
pnpm build:pages   # Production-сборка с --base=/postupish/ для GitHub Pages
pnpm preview       # Локальный предпросмотр production-сборки
```

Также доступен вспомогательный скрипт `./scripts/project.sh [install|dev|build|preview|test]`.

---

## Тестирование

В папке `server/` реализовано **80 автоматических тестов** на встроенном тест-раннере Node.js (`node --experimental-strip-types --test server/*.test.ts`):

- **Парсинг писем и защита от подделки** (`hse-mail.test.ts`, `olympiad-mail.test.ts`, `gmail-evidence.test.ts`): проверка отправителя, DMARC, фильтрация прошлых сезонов и цитат, различение создания кабинета, подачи заявки и подтверждённой регистрации.
- **OAuth и шлюз** (`gmail-service.test.ts`, `web-gateway.test.ts`): атомарное сохранение, защита от CSRF/CORS/поддельного `Host`, отзыв токенов и rate limiting.
- **Парсеры расширения** (`extension-parsers.test.ts`, `extension-tracking.test.ts`): распознавание статусов и защита от несовпадения `opportunityId`.
- **Календарь и состояния** (`opportunity-timing.test.ts`, `participation-store.test.ts`, `tracking-state.test.ts`): дедлайны по часовому поясу организатора, защита от прототипного загрязнения и устаревших ручных статусов.
- **Биллинг ЮKassa** (`billing.test.ts`): проверка полезной нагрузки v3, отклонение клиентских параметров как доказательства оплаты, валидация webhook и запрет скрытого автопродления.

---

## Дополнительная документация

- [GMAIL_SETUP.md](GMAIL_SETUP.md) — настройка локального Gmail OAuth 2.0 для синхронизации писем.
- [docs/BILLING_ARCHITECTURE.md](docs/BILLING_ARCHITECTURE.md) — архитектура подписки «Поступишь+» и интеграции ЮKassa.
- [extension/README.md](extension/README.md) — установка и архитектура Chrome-расширения (Manifest V3).
- [deploy/README.md](deploy/README.md) и [deploy/RAILWAY.md](deploy/RAILWAY.md) — деплой серверного шлюза в Docker / Railway.
- [WINDOWS_SETUP.md](WINDOWS_SETUP.md) — инструкция по запуску проекта на Windows.
- [PRODUCT_AUDIT.md](PRODUCT_AUDIT.md) — аудит продукта и технические проверки.
- [BETA_PILOT.md](BETA_PILOT.md) — план пилотного тестирования на школьниках.
- [konkurs/PASPORT.md](konkurs/PASPORT.md) и [konkurs/BIZNES.md](konkurs/BIZNES.md) — паспорт проекта и бизнес-модель.

---

## Статический хостинг и ограничения

Публичная версия на **GitHub Pages** (`https://maks1son.github.io/postupish/`) полностью статическая и не требует входа:
- Все настройки профиля, избранные вузы, календарь, портфолио и PDF-сканы хранятся локально в вашем браузере (`localStorage` и `IndexedDB`).
- Серверные интеграции (синхронизация Gmail OAuth и вебхуки ЮKassa) требуют запуска Node.js-сервера (`deploy/Dockerfile` или локальный `pnpm dev`) и не активны в чисто статической сборке.
- Сроки, правила БВИ и условия участия определяются официальными документами организаторов и приёмных комиссий; в карточках приведены прямые ссылки на первоисточники.

---

## Лицензия

Проект распространяется под лицензией [MIT](LICENSE). Источники и лицензии фотографий кампусов и иллюстраций указаны в [`public/images/campus/credits.json`](public/images/campus/credits.json), [`public/images/contests/SOURCES.md`](public/images/contests/SOURCES.md) и [`public/images/applications/README.md`](public/images/applications/README.md).
