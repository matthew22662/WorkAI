# GitHub → Render

## 1. GitHub

Загрузите в корень репозитория именно файлы из распакованного архива:

- `Dockerfile`
- `render.yaml`
- `package.json`
- `server.js`
- `index.html`
- `styles.css`
- `app.js`
- `data.js`

Папки `public` в этой версии нет и она не нужна.

## 2. Проверка перед Render

Откройте Dockerfile на GitHub. Он должен содержать строку:

```dockerfile
COPY package.json server.js index.html styles.css app.js data.js ./
```

Он не должен содержать:

```dockerfile
RUN test
public/index.html
COPY public
```

## 3. Render

Рекомендуемый вариант:

1. Удалите старый неудачный сервис или создайте новый Blueprint.
2. `New` → `Blueprint`.
3. Подключите репозиторий.
4. Render прочитает `render.yaml` из корня.
5. Введите `OPENAI_API_KEY`.

Если используете существующий сервис:

- Root Directory: пусто
- Dockerfile Path: `./Dockerfile`
- Docker Build Context Directory: `.`
- затем `Manual Deploy` → `Clear build cache & deploy`

Если в логе снова появляется команда `RUN test -f public/index.html`, Render использует старый commit, старую ветку или старый Dockerfile. В новом архиве такой команды физически нет.
