# Configuration Locale de Nginx pour EduStream (Demo)

Ce guide décrit les étapes exactes que nous avons suivies pour configurer Nginx localement sur votre PC afin de tester la diffusion de vidéos en direct (HLS) et de servir le frontend React.

## 1. Pourquoi utiliser Nginx localement ?
Dans l'environnement de développement normal (`npm run dev`), Node.js (via Vite) sert le frontend. Cependant, Node.js n'est pas optimisé pour servir des milliers de segments vidéo (fichiers `.ts` et `.m3u8`). Pour tester les performances réelles du streaming vidéo, nous utilisons Nginx comme serveur statique pour contourner Node.js et délivrer les fichiers vidéo HLS de manière fulgurante directement depuis le disque.

## 2. Étapes de Configuration

### Étape 1 : Création du fichier de configuration Nginx
Nous avons créé un fichier dédié `nginx/local-demo.conf` dans le projet principal.
Ce fichier écoute sur le **port 8080** (pour ne pas entrer en conflit avec d'autres services).
Il contient 4 blocs (locations) principaux :
1. `/` : Sert le frontend React compilé (`frontend/dist`).
2. `/hls/` : Sert directement les vidéos créées par FFmpeg (`backend/public/hls/`).
3. `/uploads/` : Sert directement les miniatures des cours (`backend/uploads/`).
4. `/api/` et `/socket.io/` : Redirigent les requêtes API et WebSockets vers Node.js (`localhost:3000`).

### Étape 2 : Lier la configuration
Nous avons créé un lien symbolique pour activer la configuration dans Nginx :
```bash
sudo ln -s /home/mohamed/projects/streaming--/nginx/local-demo.conf /etc/nginx/sites-enabled/edustream-demo
```

### Étape 3 : Résolution de l'Erreur de Port 80 (Address already in use)
Lors du redémarrage, Nginx a échoué car son fichier `default` essayait de se lier au port 80 (qui était déjà utilisé).
**Correction :** Nous avons supprimé la configuration par défaut.
```bash
sudo rm /etc/nginx/sites-enabled/default
```

### Étape 4 : Résolution de l'Erreur "500 Internal Server Error" (Permission Denied)
Nginx tourne par défaut avec l'utilisateur `www-data`. `www-data` n'a pas les permissions nécessaires pour lire les fichiers à l'intérieur de `/home/mohamed/...`.
**Correction :** Nous avons modifié la configuration globale de Nginx pour qu'il s'exécute en tant que `mohamed`.
```bash
sudo sed -i 's/user www-data;/user mohamed;/g' /etc/nginx/nginx.conf
sudo systemctl restart nginx
```

### Étape 5 : Résolution du Problème de Socket CORS (Le Live ne se lançait pas)
Lorsque le frontend accédait à `http://localhost:8080`, il essayait de se connecter aux WebSockets (Socket.IO) sur le backend (`localhost:3000`). Le backend refusait la connexion par sécurité (CORS).
**Correction :** Nous avons ajouté `http://localhost:8080` à la liste des origines autorisées dans deux fichiers du backend :
- `backend/src/app.js` (CORS de l'API Express)
- `backend/src/services/socket.js` (CORS de Socket.IO)

## 3. Comment lancer la démo Nginx ?

Pour démarrer et tester l'application via Nginx à l'avenir :

1. **Construire le Frontend** (Nginx a besoin des fichiers HTML/JS/CSS statiques) :
   ```bash
   cd frontend
   npm run build
   ```

2. **Lancer le Backend** (Il s'occupe de la DB, API et FFmpeg) :
   ```bash
   cd backend
   npm run dev
   ```

3. **Accéder à l'application** :
   Ouvrez votre navigateur sur **http://localhost:8080** !
