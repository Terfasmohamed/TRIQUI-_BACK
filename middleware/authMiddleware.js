const jwt = require("jsonwebtoken");

/**
 * Middleware d'Authentification (Auth Middleware)
 * 
 * Justification pour le prof : Ce middleware vérifie le token JWT dans le header "Authorization"
 * de chaque requête protégée. Il s'exécute AVANT la logique de la route.
 * Si le token est valide, on attache les infos de l'utilisateur (userId, role) à la requête.
 * Si le token est manquant ou invalide, on bloque l'accès avec un statut 401 (Non autorisé).
 * 
 * Utilisation dans une route protégée :
 *   router.get("/profile", authMiddleware, getProfile);
 */
const authMiddleware = (req, res, next) => {
    // 1. Récupérer le header "Authorization: Bearer <token>"
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Accès refusé. Token manquant." });
    }

    // 2. Extraire le token (enlever le préfixe "Bearer ")
    const token = authHeader.split(" ")[1];

    try {
        // 3. Vérifier et décoder le token avec notre clé secrète
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // 4. Attacher les infos décodées à la requête pour les routes suivantes
        req.user = decoded; // Contient { userId, role }

        // 5. Passer au prochain middleware/route
        next();
    } catch (error) {
        return res.status(401).json({ message: "Token invalide ou expiré." });
    }
};

module.exports = authMiddleware;
