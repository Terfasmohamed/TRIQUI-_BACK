const { Pool } = require("pg");

/**
 * Justification pour le prof : J'ai créé un fichier entier juste pour gérer la connexion
 * à la base de données. C'est le principe du "Single Responsibility Manager".
 * Si demain on passe de PostgreSQL local vers Supabase, j'ai juste à changer
 * l'URL de DATABASE_URL dans mon fichier .env, sans rien toucher ici !
 */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Pour s'assurer que si y a un plantage BDD ça ne casse pas tout le serveur, on l'affiche juste
pool.on("error", (err, client) => {
  console.error("Erreur inattendue à PostgreSQL", err);
});

// Exporter pour pouvoir exécuter des requêtes à d'autres endroits de l'app' (dans les modèles)
module.exports = {
  query: (text, params) => pool.query(text, params),
};
