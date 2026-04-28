require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const postRoutes = require("./routes/postRoutes");
const storageRoutes = require("./routes/storageRoutes");

const app = express();

app.use(express.json());
app.use(cors());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/storage", storageRoutes);

app.get("/", (req, res) => {
  res.send("API TriQI+ est en ligne !");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Le serveur tourne sur le port ${PORT} !`);
});