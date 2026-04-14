const { BlobServiceClient } = require("@azure/storage-blob");
const { v4: uuidv4 } = require("uuid");
const path = require("path");

/**
 * Upload a file buffer to Azure Blob Storage and return the public URL.
 * @param {Buffer} fileBuffer - The file data buffer
 * @param {string} originalName - Original filename (used for extension)
 * @returns {Promise<string>} The public Azure Blob URL
 */
const uploadToAzure = async (fileBuffer, originalName) => {
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const containerName = process.env.IMAGE_CONTAINER_NAME;
  const blobBaseUrl = process.env.BLOB_BASE_URL;

  const blobServiceClient =
    BlobServiceClient.fromConnectionString(connectionString);
  const containerClient = blobServiceClient.getContainerClient(containerName);

  // Generate a unique blob name
  const ext = path.extname(originalName);
  const blobName = `email-templates/${uuidv4()}${ext}`;

  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  // Upload with content type
  const contentType = getContentType(ext);
  await blockBlobClient.uploadData(fileBuffer, {
    blobHTTPHeaders: { blobContentType: contentType },
  });

  const url = `${blobBaseUrl}/${containerName}/${blobName}`;
  console.log(`✅ Uploaded to Azure: ${url}`);
  return url;
};

function getContentType(ext) {
  const map = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
  };
  return map[ext.toLowerCase()] || "application/octet-stream";
}

module.exports = { uploadToAzure };
