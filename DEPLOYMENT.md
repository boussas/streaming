# Guide de Déploiement en Production (Nginx + Node.js)

Ce guide explique comment déployer la plateforme EduStream sur un serveur Linux (Ubuntu 22.04 recommandé) en utilisant **Nginx** comme proxy inverse et serveur statique haute performance pour le streaming HLS, et **PM2** pour gérer l'application Node.js.

## 1. Prérequis Serveur

Connectez-vous à votre serveur VPS ou serveur dédié (ex: DigitalOcean, AWS EC2, OVH) :
```bash
ssh root@votre_ip_serveur
```

## 2. Installation des dépendances

Installez Node.js, Nginx, FFmpeg et PM2 :

```bash
# Mettre à jour le système
sudo apt update && sudo apt upgrade -y

# Installer Nginx et FFmpeg
sudo apt install nginx ffmpeg -y

# Installer Node.js (Version 20.x)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Installer PM2 (Gestionnaire de processus Node.js)
sudo npm install -g pm2
```

## 3. Préparation des dossiers et du projet

Créez le dossier d'hébergement, donnez les bonnes permissions et clonez votre code :

```bash
# Créer les dossiers
sudo mkdir -p /var/www/streaming/frontend
sudo mkdir -p /var/www/streaming/backend
sudo mkdir -p /var/www/streaming/hls

# Donner les permissions à l'utilisateur actuel (remplacez 'ubuntu' par votre nom d'utilisateur si différent)
sudo chown -R $USER:$USER /var/www/streaming
sudo chmod -R 775 /var/www/streaming
```

Uploadez ou clonez votre code source dans `/var/www/streaming/`.

## 4. Configuration du Backend

```bash
cd /var/www/streaming/backend

# Installer les dépendances
npm install

# Configurer l'environnement
cp .env.example .env
```

Éditez le fichier `.env` (`nano .env`) en modifiant ces valeurs clés :
```env
PORT=3000
DATABASE_URL="votre_url_mysql_ou_postgres"
JWT_SECRET="une_cle_secrete_tres_longue_et_complexe"
# ⚠️ CRITIQUE : Le dossier où Nginx ira lire les vidéos
HLS_OUTPUT_DIR="/var/www/streaming/hls"
```

Générez la base de données et démarrez le serveur :
```bash
npx prisma generate
npx prisma db push

# Démarrer avec PM2
pm2 start src/app.js --name "edustream-api"
pm2 save
pm2 startup
```

## 5. Construction du Frontend (React)

```bash
cd /var/www/streaming/frontend

# Installer les dépendances
npm install

# Construire la version de production
npm run build
```
Le code compilé se trouvera dans `/var/www/streaming/frontend/dist`.

## 6. Configuration de Nginx

C'est ici que la magie opère. Nginx va servir les fichiers React, rediriger l'API vers Node.js, et servir les fichiers HLS de manière ultra-rapide.

Créez un nouveau fichier de configuration :
```bash
sudo nano /etc/nginx/sites-available/edustream
```

Collez cette configuration (remplacez `votredomaine.com` par votre vrai domaine) :

```nginx
server {
    listen 80;
    server_name votredomaine.com www.votredomaine.com;

    # 1. Frontend React
    location / {
        root /var/www/streaming/frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # 2. Vidéos HLS (Très haute performance)
    location /hls/ {
        alias /var/www/streaming/hls/;
        
        # Autoriser CORS pour le lecteur vidéo
        add_header Cache-Control "no-cache";
        add_header Access-Control-Allow-Origin "*";
        add_header Access-Control-Allow-Methods "GET";
        add_header Access-Control-Allow-Headers "Origin, X-Requested-With, Content-Type, Accept";
        
        types {
            application/vnd.apple.mpegurl m3u8;
            video/mp2t ts;
        }
    }

    # 3. API Node.js
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 4. WebSockets (Socket.IO pour le Live)
    location /socket.io/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
    }
}
```

Activez le site et relancez Nginx :
```bash
sudo ln -s /etc/nginx/sites-available/edustream /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## 7. Sécurisation HTTPS (Certbot / Let's Encrypt)

Pour que la webcam et le micro fonctionnent chez le professeur, le site **doit absolument être en HTTPS**.

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d votredomaine.com -d www.votredomaine.com
```

C'est terminé ! Votre plateforme de streaming est maintenant en ligne, robuste, et propulsée par Nginx pour une diffusion optimale.
