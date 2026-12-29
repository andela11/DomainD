FROM node:22-alpine

WORKDIR /app

# Install dependencies (including tsx used by npm start)
COPY package*.json ./
RUN npm install --include=dev --legacy-peer-deps

# Copy backend source and Firebase public config
COPY server.ts tsconfig.json firebase-applet-config.json ./
COPY server ./server

ENV NODE_ENV=production
ENV SERVE_STATIC=false
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["npm", "run", "start"]
