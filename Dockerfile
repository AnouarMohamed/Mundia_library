FROM node:26-alpine3.23@sha256:b8c56f4bf34a261b6f580d6b0bc56cee3bd0271208a8457935d47d5778b411cc AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
RUN npm run deps:build-native

FROM base AS builder
ARG NEXT_PUBLIC_API_ENDPOINT
ARG NEXT_PUBLIC_PROD_API_ENDPOINT
ARG NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
ENV NEXT_PUBLIC_API_ENDPOINT=$NEXT_PUBLIC_API_ENDPOINT
ENV NEXT_PUBLIC_PROD_API_ENDPOINT=$NEXT_PUBLIC_PROD_API_ENDPOINT
ENV NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT=$NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
RUN test -n "$NEXT_PUBLIC_API_ENDPOINT" \
    && test -n "$NEXT_PUBLIC_PROD_API_ENDPOINT"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/builddb \
    APP_ENV=development \
    NEXTAUTH_SECRET=build-only-not-a-production-secret \
    AUTH_SECRET=build-only-not-a-production-secret \
    NEXTAUTH_URL=http://localhost:3000 \
    ENABLE_WORKFLOWS=false \
    npm run build

FROM deps AS db-tools
COPY drizzle.config.ts tsconfig.json ./
COPY database ./database
COPY migrations ./migrations
COPY dummybooks.json ./dummybooks.json

FROM base AS runner-files
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
RUN rm -rf ./node_modules/next/node_modules/postcss
COPY --from=builder /app/node_modules/postcss ./node_modules/next/node_modules/postcss

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV APP_ENV=production
ENV HOSTNAME=0.0.0.0
RUN apk upgrade --no-cache \
    && addgroup -S -g 10001 app \
    && adduser -S -D -H -u 10001 -G app app \
    && rm -rf /usr/local/lib/node_modules /opt/yarn-v1.22.22 \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx \
        /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY --from=runner-files --chown=10001:10001 /app /app
USER 10001:10001
EXPOSE 3000
CMD ["server.js"]
