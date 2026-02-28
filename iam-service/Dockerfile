FROM node:18-slim
WORKDIR /app
RUN apt-get update && apt-get install -y openssl libssl-dev ffmpeg && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY prisma ./prisma/
RUN npm install
COPY . .
RUN npx prisma generate
EXPOSE 3001
CMD ["npm", "start"]
