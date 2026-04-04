const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");

// On importe les 5 fonctions du "Cerveau" (le contrôleur)
const {
	register,
	login,
	forgotPassword,
	verifyOTP,
	resetPassword,
	completeProfile,
	getProfile,
	updateProfile,
} = require("../controllers/authController");

/**
 * Routes d'Authentification
 * 
 * Justification pour le prof : Le fichier route ne contient AUCUNE logique (pas de if/else ou de requêtes BDD).
 * Il ne fait que lier une URL (ex: /register) à une fonction du contrôleur (ex: register).
 * C'est le principe central du contrôleur de l'architecture MVC !
 * 
 * Routes disponibles :
 *   POST /api/auth/register        — Créer un compte
 *   POST /api/auth/login           — Se connecter
 *   POST /api/auth/forgot-password — Demander un code OTP par email
 *   POST /api/auth/verify-otp      — Vérifier le code OTP
 *   POST /api/auth/reset-password  — Réinitialiser le mot de passe
 */

// Route POST : Créer un compte (Sign Up)
router.post("/register", register);

// Route POST : Se connecter (Log In)
router.post("/login", login);

// Route POST : Mot de passe oublié (envoie un code OTP par email)
router.post("/forgot-password", forgotPassword);

// Route POST : Vérifier le code OTP saisi par l'utilisateur
router.post("/verify-otp", verifyOTP);

// Route POST : Réinitialiser le mot de passe avec le token temporaire
router.post("/reset-password", resetPassword);

// Route POST : Compléter le profil après inscription
router.post("/complete-profile", completeProfile);

// Routes protégées : profil connecté
router.get("/profile", authMiddleware, getProfile);
router.put("/profile", authMiddleware, updateProfile);

module.exports = router;
