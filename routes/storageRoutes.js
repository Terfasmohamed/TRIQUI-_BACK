const express = require("express");
const router = express.Router();
const multer = require("multer");
const { uploadFile } = require("../controllers/storageController");
const authMiddleware = require("../middleware/authMiddleware");

// Configuration de multer en mémoire
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// Route d'upload protégée (optionnel: tu peux la laisser publique si besoin)
router.post("/upload", authMiddleware, upload.single("file"), uploadFile);

module.exports = router;
