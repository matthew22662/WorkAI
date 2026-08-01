# Класс 7 AI — исправленная версия Render

Версия: `CLASS7-AI-RENDER-CLEAN-2026-08-01-V4`

## Главное исправление

- папка `public` не требуется;
- в Dockerfile нет команды `RUN test ...`;
- Docker копирует только существующие файлы;
- сервер раздаёт `index.html`, `styles.css`, `app.js` и `data.js` из корня проекта.

## Загрузка

1. Распакуйте ZIP.
2. Загрузите содержимое в корень GitHub-репозитория.
3. Убедитесь, что в GitHub открыт новый Dockerfile и в нём нет слов `RUN test` и `public/index.html`.
4. В Render выполните **Manual Deploy → Clear build cache & deploy**.

Лучше удалить старый Blueprint-сервис и создать новый через **New → Blueprint**, если Render продолжает показывать старую команду.
