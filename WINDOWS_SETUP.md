# Продолжение работы на Windows

Установите Git и Node.js 24 LTS, затем pnpm 10.28.0:

```powershell
npm install --global pnpm@10.28.0
```

## Перенос архивом прямо сейчас

Распакуйте архив postupish-windows-source.zip в обычную папку, например C:\Projects\postupish. Откройте её как локальный проект в Codex на Windows. В терминале этой папки выполните:

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Откройте адрес, который выведет Vite. Для проверки и сборки выполните pnpm build. Bash и macOS-скрипт для этого не нужны. Зависимости устанавливаются заново под Windows; переносить node_modules с Mac нельзя.

Если нужна сохранённая Git-история, вместо распаковки исходников перенесите postupish.bundle и выполните:

```powershell
git clone .\postupish.bundle postupish
cd postupish
git remote remove origin
pnpm install --frozen-lockfile
pnpm dev
```

Удаление origin здесь убирает ссылку на локальный bundle. Позже подключите фактический GitHub-репозиторий командой git remote add origin с его URL.

## После настройки GitHub

Приватный репозиторий: https://github.com/maks1son/postupish. После первичной загрузки исходников (статус указан в PROJECT_STATE.md) выполните под своим GitHub-аккаунтом:

```powershell
git clone https://github.com/maks1son/postupish.git
cd postupish
pnpm install --frozen-lockfile
pnpm dev
```

Откройте клонированную папку postupish в Codex. Для клонирования приватного репозитория нужна авторизация Git в GitHub; также можно клонировать через GitHub Desktop.

При смене компьютера сначала сохраните и отправьте изменения на текущем компьютере. На втором компьютере при чистом рабочем дереве:

```powershell
git pull --ff-only
pnpm install --frozen-lockfile
pnpm dev
```

## Контекст для Codex

Войдите в свой аккаунт и откройте именно папку проекта. Передайте агенту: «Прочитай AGENTS.md и PROJECT_STATE.md и продолжим работу над лендингом». Эти файлы содержат решения по дизайну, состояние реализации и правила сохранения.

Вход в аккаунт сам по себе не заменяет перенос исходников. Инструкция по Windows: https://learn.chatgpt.com/docs/windows/windows-app.
