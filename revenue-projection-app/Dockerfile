# Stage 1: build the React app
FROM node:sha256:0301ca331a12fbc04ba75c8b6f1e73a54e6f2704c4c68be7207f03703342ad87 AS builder
WORKDIR /app

# Copy package manifests first for efficient caching. Use a glob to match package.json and package-lock.json if present.
COPY package*.json ./

# Install dependencies. Prefer npm ci when a lockfile exists; fall back to npm install.
RUN if [ -f package-lock.json ]; then npm ci --legacy-peer-deps; else npm install --legacy-peer-deps; fi

# Copy sources and build
COPY . .
RUN npm run build

# Stage 2: serve with nginx
FROM nginx:sha256:0301ca331a12fbc04ba75c8b6f1e73a54e6f2704c4c68be7207f03703342ad87
COPY --from=builder /app/build /usr/share/nginx/html
# Optional: overwrite default conf with your nginx.conf if present
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]