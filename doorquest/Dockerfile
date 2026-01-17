FROM node:25-alpine

WORKDIR /app

# зависимости
COPY package.json ./
RUN npm install --omit=dev

# код
COPY server.js ./
COPY public ./public
COPY questions.txt ./questions.txt

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000
CMD ["node", "server.js"]
