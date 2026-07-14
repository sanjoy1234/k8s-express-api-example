FROM node:22-alpine AS builder
WORKDIR /build
COPY src/package*.json ./
RUN npm ci --omit=dev
COPY src/ .

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /build /app
USER node
EXPOSE 3001
CMD ["node","src/index.js"]
