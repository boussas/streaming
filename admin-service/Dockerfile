FROM node:18-slim
WORKDIR /app
RUN apt-get update && apt-get install -y openssl libssl-dev ffmpeg && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3006
CMD ["npm", "start"]
