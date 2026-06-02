# ---- Build stage: compile client + server ----
FROM node:20-alpine AS build
WORKDIR /app

# Install deps first (better layer caching)
COPY server/package*.json server/
COPY client/package*.json client/
RUN cd server && npm ci
RUN cd client && npm ci

# Copy sources and build. The client's vite build outputs to ../server/public
# (see client/vite.config.ts), so the server serves it as static files.
COPY . .
RUN cd client && npm run build
RUN cd server && npm run build

# ---- Run stage: production-only image ----
FROM node:20-alpine AS run
WORKDIR /app/server
ENV NODE_ENV=production

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/server/dist ./dist
COPY --from=build /app/server/public ./public

# Render injects $PORT; the server reads process.env.PORT (falls back to 3001).
EXPOSE 3001
CMD ["node", "dist/index.js"]
