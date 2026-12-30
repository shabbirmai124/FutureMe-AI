FROM node:24-bookworm-slim AS build
WORKDIR /build
COPY package*.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY src src
COPY db db
COPY public public
COPY scripts scripts
RUN npm run build
FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data && chmod 700 /data
COPY --from=build /build/dist/FutureMe.cjs ./FutureMe.cjs
ENV NODE_ENV=production FUTUREME_DB=/data/futureme.sqlite PORT=8765
USER node
CMD ["node","FutureMe.cjs"]
