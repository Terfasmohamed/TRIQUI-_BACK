const supabase = require("../config/supabase");
const crypto = require("crypto");

const uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded." });
    }

    const file = req.file;
    const fileExt = file.originalname.split(".").pop();
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${fileExt}`;
    const filePath = `uploads/${fileName}`;

    const { data, error } = await supabase.storage
      .from("photos")
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      console.error("Supabase Storage Error:", error);
      return res.status(500).json({ message: "Failed to upload to storage." });
    }

    // Obtenir l'URL publique
    const { data: { publicUrl } } = supabase.storage
      .from("photos")
      .getPublicUrl(filePath);

    console.log("📸 Image Uploadée :", publicUrl);

    return res.status(200).json({
      message: "File uploaded successfully.",
      url: publicUrl,
    });
  } catch (error) {
    console.error("Upload Controller Error:", error);
    return res.status(500).json({ message: "An unexpected error occurred during upload." });
  }
};

module.exports = {
  uploadFile,
};
