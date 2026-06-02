FROM node:20-alpine AS builder

WORKDIR /app

# Install server deps and build
COPY server/package*.json ./server/
RUN cd server && npm ci

COPY server/ ./server/
RUN cd server && npm run build

# Install client deps and build
COPY client/package*.json ./client/
RUN cd client && npm ci

COPY client/ ./client/
RUN cd client && npm run build   # output goes to server/public

# ---- Runtime image ----
FROM node:20-alpine

WORKDIR /app
COPY --from=builder /app/server/dist ./dist
COPY --from=builder /app/server/public ./public
COPY --from=builder /app/server/package*.json ./
RUN npm ci --omit=dev

EXPOSE 3001
CMD ["node", "dist/index.js"]
