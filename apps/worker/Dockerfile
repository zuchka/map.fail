FROM node:20-alpine
WORKDIR /app
RUN corepack enable
COPY package.json ./
COPY ../../packages/db/prisma ./prisma
RUN pnpm install --prod
COPY dist ./dist
CMD ["node", "dist/index.js"]
