const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  getShipperPosts,
  getClientPosts,

  // ✅ NEW
  getShipperPostById,
  getClientPostById,

  newShipperPost,
  newClientPost,
  deleteShipperPost,
  deleteClientPost,
} = require("../controllers/postController");

// Public (feed)
router.get("/shipper", getShipperPosts);
router.get("/client", getClientPosts);

// ✅ NEW: details
router.get("/shipper/:id", getShipperPostById);
router.get("/client/:id", getClientPostById);

// Create
router.post("/shipper", authMiddleware, newShipperPost);
router.post("/client", authMiddleware, newClientPost);

// Delete
router.delete("/shipper/:id", authMiddleware, deleteShipperPost);
router.delete("/client/:id", authMiddleware, deleteClientPost);

module.exports = router;