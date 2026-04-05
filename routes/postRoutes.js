const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  getShipperPosts,
  getClientPosts,
  newShipperPost,
  newClientPost,
  deleteShipperPost,
  deleteClientPost,
} = require("../controllers/postController");

// Public (feed)
router.get("/shipper", getShipperPosts);
router.get("/client", getClientPosts);

// Create (you can remove authMiddleware if you want it public)
router.post("/shipper", authMiddleware, newShipperPost);
router.post("/client", authMiddleware, newClientPost);

// Delete (usually protected)
router.delete("/shipper/:id", authMiddleware, deleteShipperPost);
router.delete("/client/:id", authMiddleware, deleteClientPost);

module.exports = router;