const express = require("express");
const multer = require("multer");
const { uploadToAzure } = require("../utils/azureBlob");

const router = express.Router();

// Use memory storage so we get a buffer to send to Azure
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/svg+xml",
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

/**
 * POST /api/upload
 * Accepts a single image file, uploads it to Azure Blob Storage,
 * and returns the permanent public URL.
 */
router.post("/", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided" });
    }

    const url = await uploadToAzure(req.file.buffer, req.file.originalname);

    res.json({
      success: true,
      url,
      originalName: req.file.originalname,
      size: req.file.size,
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ error: error.message || "Failed to upload image" });
  }
});

module.exports = router;
