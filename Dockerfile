FROM node:22-alpine

WORKDIR /app

# В проекте нет этапа сборки и нет обязательной папки public.
# Копируем только реально существующие файлы.
COPY package.json server.js index.html styles.css app.js data.js ./

ENV NODE_ENV=production
ENV PORT=10000
EXPOSE 10000

CMD ["node", "server.js"]
