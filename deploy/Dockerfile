FROM node:26.15.1-trixie-slim AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . ./
ARG SITE_URL
RUN SITE_URL="$SITE_URL" npm run build

FROM node:26.15.1-trixie-slim AS live-trains
WORKDIR /srv/live-trains
COPY package.json ./
COPY shared shared
COPY server server
USER node
ENV HOST=0.0.0.0
ENV PORT=8081
CMD ["node", "server/main.ts"]

FROM nginx:1.30-alpine AS website
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /build/dist /srv/website
USER nginx
