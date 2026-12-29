FROM node:26-trixie-slim AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . ./
ARG SITE_URL
RUN SITE_URL="$SITE_URL" npm run build

FROM node:26-trixie-slim AS live-trains
WORKDIR /srv/live-trains
COPY package.json ./
COPY shared shared
COPY server server
COPY scripts/checkRecordings.ts scripts/
COPY src/announcer/knownClips.ts src/announcer/catalogue.json src/announcer/voices.json src/announcer/
COPY src/announcer/acoustics/backgroundFiles.ts src/announcer/acoustics/
USER 101:101
ENV HOST=0.0.0.0
ENV PORT=8081
ENV RECORDINGS_DIR=/srv/recordings
CMD ["node", "server/main.ts"]

FROM nginx:1.30-alpine AS website
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /build/dist /srv/website
USER nginx
