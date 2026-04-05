const Posts = require("../models/posts");

// ---------------------------
// GET /shipper-posts
// ---------------------------
const getShipperPosts = async (req, res) => {
  try {
    const {
      origin_wilaya,
      destination,
      type,
      phone,
      limit,
      offset,
      newestFirst,
    } = req.query;

    const posts = await Posts.listShipperPosts({
      origin_wilaya,
      destination,
      type,
      phone,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
      newestFirst: newestFirst === undefined ? true : newestFirst !== "false",
    });

    return res.status(200).json({
      message: "Shipper posts fetched successfully.",
      posts,
    });
  } catch (error) {
    console.error("Error fetching shipper posts:", error);
    return res.status(500).json({
      message: "An unexpected error occurred while fetching shipper posts.",
    });
  }
};

// ---------------------------
// GET /client-posts
// ---------------------------
const getClientPosts = async (req, res) => {
  try {
    const { origin_wilaya, destination, limit, offset, newestFirst } = req.query;

    const posts = await Posts.listClientPosts({
      origin_wilaya,
      destination,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
      newestFirst: newestFirst === undefined ? true : newestFirst !== "false",
    });

    return res.status(200).json({
      message: "Client posts fetched successfully.",
      posts,
    });
  } catch (error) {
    console.error("Error fetching client posts:", error);
    return res.status(500).json({
      message: "An unexpected error occurred while fetching client posts.",
    });
  }
};

// ---------------------------
// POST /shipper-posts
// ---------------------------
const newShipperPost = async (req, res) => {
  try {
    const {
      origin_wilaya,
      destination,
      wilaya_passage,
      type,
      weight,
      volume,
      phone,
      description,
      image,
    } = req.body;

    // Minimal validation (based on your table)
    if (!origin_wilaya || !destination) {
      return res.status(400).json({
        message: "origin_wilaya and destination are required.",
      });
    }

    const post = await Posts.createShipperPost({
      origin_wilaya,
      destination,
      wilaya_passage, // should be json / array / object (jsonb)
      type,
      weight: weight !== undefined && weight !== null && weight !== "" ? Number(weight) : null,
      volume: volume !== undefined && volume !== null && volume !== "" ? Number(volume) : null,
      phone,
      description,
      image,
    });

    return res.status(201).json({
      message: "Shipper post created successfully.",
      post,
    });
  } catch (error) {
    console.error("Error creating shipper post:", error);
    return res.status(500).json({
      message: "An unexpected error occurred while creating shipper post.",
    });
  }
};

// ---------------------------
// POST /client-posts
// ---------------------------
const newClientPost = async (req, res) => {
  try {
    const {
      image,
      description,
      weight,
      volume,
      origin_wilaya,
      destination,
    } = req.body;

    if (!origin_wilaya || !destination) {
      return res.status(400).json({
        message: "origin_wilaya and destination are required.",
      });
    }

    const post = await Posts.createClientPost({
      image,
      description,
      weight: weight !== undefined && weight !== null && weight !== "" ? Number(weight) : null,
      volume: volume !== undefined && volume !== null && volume !== "" ? Number(volume) : null,
      origin_wilaya,
      destination,
    });

    return res.status(201).json({
      message: "Client post created successfully.",
      post,
    });
  } catch (error) {
    console.error("Error creating client post:", error);
    return res.status(500).json({
      message: "An unexpected error occurred while creating client post.",
    });
  }
};

// ---------------------------
// DELETE /shipper-posts/:id
// ---------------------------
const deleteShipperPost = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Post id is required." });
    }

    const existing = await Posts.getShipperPostById(id);
    if (!existing) {
      return res.status(404).json({ message: "Shipper post not found." });
    }

    await Posts.deleteShipperPost(id);

    return res.status(200).json({
      message: "Shipper post deleted successfully.",
    });
  } catch (error) {
    console.error("Error deleting shipper post:", error);
    return res.status(500).json({
      message: "An unexpected error occurred while deleting shipper post.",
    });
  }
};

// ---------------------------
// DELETE /client-posts/:id
// ---------------------------
const deleteClientPost = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Post id is required." });
    }

    const existing = await Posts.getClientPostById(id);
    if (!existing) {
      return res.status(404).json({ message: "Client post not found." });
    }

    await Posts.deleteClientPost(id);

    return res.status(200).json({
      message: "Client post deleted successfully.",
    });
  } catch (error) {
    console.error("Error deleting client post:", error);
    return res.status(500).json({
      message: "An unexpected error occurred while deleting client post.",
    });
  }
};

module.exports = {
  getShipperPosts,
  getClientPosts,
  newShipperPost,
  newClientPost,
  deleteShipperPost,
  deleteClientPost,
};