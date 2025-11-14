import cloudinary from "../middleware/cloudinary.js";

export const deleteImage = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    if (result.result === "ok") {
      console.log("🗑️ Image deleted:", publicId);
      return true;
    } else {
      console.warn("⚠️ No image deleted or already gone:", publicId);
      return false;
    }
  } catch (err) {
    console.error("❌ Error deleting image:", err.message);
    throw err;
  }
};
