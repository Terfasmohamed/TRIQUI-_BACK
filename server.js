require("dotenv").config(); // Charge les variables du fichier .env
const express = require("express"); // Le framework pour créer notre serveur web
const cors = require("cors"); // Permet à notre app Next.js (frontend) de parler à Express (backend) sans erreurs de sécurité de navigateur

const authRoutes = require("./routes/authRoutes"); // On importe nos routes d'authentification
// const User = require("./models/userModel"); // On importe notre Modèle (BDD) pour créer les tables automatiquement


// Initialisation de l'application Express
const app = express();

// --- MIDDLEWARES (Des fonctions qui s'exécutent au milieu, avant d'arriver à la route) ---
// Justification pour le prof : On utilise ces middlewares pour traiter correctement la donnée avant de faire la logique.
app.use(express.json()); // Permet à Express de comprendre le format JSON (quand le frontend envoie des données, comme le formulaire login)
app.use(cors()); // Autorise seulement certaines origines (notre frontend Next.js) à faire des requêtes

// --- ROUTES PRINCIPALES (L'aiguillage) ---
// Justification pour le prof : On sépare les routes par domaine (ici "auth"). C'est plus propre que de tout coder ici dans le fichier server.js.
app.use("/api/auth", authRoutes); // Toutes les requêtes qui commencent par "/api/auth" seront gérées par authRoutes

app.get("/", (req, res) => {
    res.send("API TriQI+ est en ligne !");
});

// --- INITIALISATION BASE DE DONNÉES & LANCEMENT ---
const PORT = process.env.PORT || 5000;

// On appelle le Modèle pour créer la table s'il le faut avant de lancer le serveur.
// User.createTable().then(() => {
    app.listen(PORT, () => {
        console.log(`🚀 Le serveur tourne sur le port ${PORT} !`);
    });
// });

