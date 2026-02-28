# 🚀 EduStream - Microservices Streaming Platform

EduStream is a high-performance, scalable online learning platform built with a **Microservices Architecture**. It supports user authentication, course catalog management, enrollment tracking, social interactions, and **real-time HLS video streaming**.

---

## 🏗️ System Architecture

The application is split into several specialized microservices, coordinated via an **Nginx API Gateway**.

| Service | Responsibility | Port |
| :--- | :--- | :--- |
| **Nginx** | API Gateway & HLS File Server | `8080` (or `80`) |
| **IAM Service** | Identity & Access Management (JWT, Auth) | `3001` |
| **Catalog Service** | Course & Video Metadata Management | `3002` |
| **Learning Service** | Enrollments, Progress & Quizzes | `3003` |
| **Social Service** | Comments, Ratings & Playlists | `3004` |
| **Media Service** | Live Streaming, FFmpeg Transcoding & WebSockets | `3005` |
| **Admin Service** | Back-office & Analytics | `3006` |
| **Frontend** | React + Vite User Interface | `5173` |

---

## 🛠️ Prerequisites

Before you begin, ensure you have the following installed:
- [Docker](https://www.docker.com/) & [Docker Compose](https://docs.docker.com/compose/)
- [Node.js](https://nodejs.org/) (v18+) - *Optional, for local development*
- [PostgreSQL](https://www.postgresql.org/) - *Managed via Docker*

---

## 🚀 Getting Started

### 1. Clone & Environment
```bash
git clone https://github.com/Hamza-br/EduStream.git
cd EduStream
```

### 2. Launch Infrastructure
Start all microservices and databases using Docker Compose:
```bash
docker-compose up -d --build
```
*Note: This will start 5 PostgreSQL databases, Kafka/Zookeeper, 6 Microservices, and Nginx.*

---

## 🗄️ Database Setup (Crucial)

Each microservice uses **Prisma ORM**. You must push the schemas to the respective databases and seed the initial data.

### 1. Load All Schemas
Run this command for each service to initialize the database tables:

```bash
# IAM (Identity)
docker-compose exec iam-service npx prisma migrate dev --name init

# Catalog (Courses/Videos)
docker-compose exec catalog-service npx prisma migrate dev --name init

# Learning (Enrollments)
docker-compose exec learning-service npx prisma migrate dev --name init

# Social (Comments/Ratings)
docker-compose exec social-service npx prisma migrate dev --name init

# Media (Live Streams)
docker-compose exec media-service npx prisma migrate dev --name init
```

### 2. Seed the IAM Database
This will create the default Admin, Teacher, and Student accounts:

```bash
docker-compose exec iam-service npx prisma db seed
```

---

## 🔑 Demo Accounts

After seeding, you can use these credentials to log in:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@edustream.com` | `password123` |
| **Teacher** | `teacher1@edustream.com` | `password123` |
| **Student** | `student1@edustream.com` | `password123` |

---

## 📺 Running the Frontend

Navigate to the frontend directory and start the development server:
```bash
cd frontend
npm install
npm run dev
```
The frontend will be available at `http://localhost:5173`.

---

## 📡 Networking & API Gateway

- **API Gateway:** All requests should ideally go through Nginx at `http://localhost:8080`.
- **HLS Segments:** Served directly by Nginx at `http://localhost:8080/hls/`.
- **Direct Service Access:** You can also access services directly on their respective ports (3001-3006) for debugging.

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express, Prisma ORM
- **Database:** PostgreSQL (Separated for each microservice)
- **Messaging:** Kafka (Event-driven communication)
- **Streaming:** FFmpeg, HLS, WebSockets (Socket.io)
- **Gateway:** Nginx (Proxy & Asset Server)
- **Frontend:** React, Vite, Axios, Hls.js
