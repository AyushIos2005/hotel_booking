
# Use Node.js LTS
FROM node:22-alpine

# Set working directory
WORKDIR /app

# Install dependencies first (better Docker layer caching)
COPY backend/package*.json ./

RUN npm ci --omit=dev

# Copy backend source code
COPY backend/ .

# Use production environment
ENV NODE_ENV=production

# Backend port
EXPOSE 3000

# Run backend
CMD ["npm", "start"]
