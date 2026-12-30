FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
EXPOSE 5173
# Dev server keeps the /api proxy to the backend container working via
# VITE_API_BASE; for a real deployment, build static assets behind nginx.
ENV VITE_API_BASE=http://localhost:8000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
