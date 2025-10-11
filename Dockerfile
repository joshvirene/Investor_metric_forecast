# Stage 1: Build the React app
FROM node:18-alpine AS builder
WORKDIR /app

# Copy package manifests first for efficient caching
COPY package*.json ./

# Install dependencies. Use npm ci if package-lock.json exists
RUN if [ -f package-lock.json ]; then npm ci --legacy-peer-deps; else npm install --legacy-peer-deps; fi

# Copy the rest of the application source code and build the app
COPY . .
RUN npm run build

# Stage 2: Serve the app with Nginx
FROM nginx:stable-alpine
# Copy the build output from the builder stage to Nginx's default directory
COPY --from=builder /app/build /usr/share/nginx/html

# Optional: Overwrite the default Nginx configuration if a custom nginx.conf is provided
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 8080 for Elastic Beanstalk
EXPOSE 8080

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
