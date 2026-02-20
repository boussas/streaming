# EduStream - Plateforme de Streaming de Cours

Plateforme de streaming de cours en ligne avec authentification, gestion de vidéos HLS, et tableau de bord.

## Architecture

```
streaming/
├── backend/          # Node.js + Express API
├── frontend/         # React + Vite
└── nginx/            # Configuration streaming HLS
```

## Prérequis

- Node.js 18+
- PostgreSQL 14+
- FFmpeg (pour la transcoding HLS)
- Nginx avec module RTMP (optionnel, pour le streaming live)

## Installation

### 1. Base de données

```bash
# Créer une base PostgreSQL
createdb streaming_db
```

### 2. Backend

```bash
cd backend
npm install

# Configurer l'environnement
cp .env.example .env
# Éditer .env avec vos paramètres

# Générer le client Prisma et migrer
npx prisma generate
npx prisma migrate dev

# Seed (données de test)
npm run seed

# Lancer le serveur
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

## Comptes de démonstration

| Rôle | Email | Mot de passe |
|------|-------|--------------|
| Admin | admin@streaming.local | password123 |
| Enseignant | teacher@streaming.local | password123 |
| Étudiant | student@streaming.local | password123 |

## API Endpoints

### Authentification
- `POST /api/auth/register` - Inscription
- `POST /api/auth/login` - Connexion
- `GET /api/auth/me` - Profil actuel
- `POST /api/auth/refresh` - Rafraîchir le token

### Cours
- `GET /api/courses` - Liste des cours
- `GET /api/courses/:id` - Détail d'un cours
- `POST /api/courses` - Créer un cours (enseignant)
- `POST /api/courses/:id/enroll` - S'inscrire

### Vidéos
- `POST /api/videos/course/:id` - Upload vidéo
- `POST /api/videos/:id/progress` - Suivi progression

### Playlists, Commentaires, Notes, Statistiques
Voir documentation complète dans `/backend/src/routes/`

## Configuration Nginx (Production)

Copier `nginx/nginx.conf` vers `/etc/nginx/nginx.conf` et adapter les chemins.

Le serveur HTTP sur le port 8080 sert les segments HLS.

## Développement

```bash
# Backend (port 3000)
cd backend && npm run dev

# Frontend (port 5173)
cd frontend && npm run dev
```

Le proxy Vite redirige `/api` vers le backend.

## Technologies

- **Backend**: Node.js, Express, Prisma, PostgreSQL
- **Frontend**: React, React Router, Axios, hls.js
- **Streaming**: Nginx RTMP, FFmpeg, HLS
