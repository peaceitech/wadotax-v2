const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;
export const photoAccept = TYPES.join(",");

/*
 * Reads a chosen picture. It stays in memory: nothing is uploaded and nothing
 * is saved in the browser. Rejects with a message for the person choosing it.
 */
export async function readPhoto(file) {
  if (!TYPES.includes(file.type) || file.size > MAX_BYTES)
    throw new Error("Choose a JPG, PNG or WebP up to 2 MB.");
  try {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    // A file can have an image type and still not be an image.
    const image = new Image();
    image.src = url;
    await image.decode();
    return url;
  } catch {
    throw new Error("This image could not be opened.");
  }
}
