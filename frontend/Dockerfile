FROM node:20-alpine AS builder
ARG BUILD_MODE=development
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN if [ "$BUILD_MODE" = "engineer" ]; \
    then npx vite build --mode engineer; \
    else npm run build; \
    fi

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
