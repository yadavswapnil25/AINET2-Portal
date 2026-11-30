// Shrinks large photos in the browser before they are uploaded, so they stay
// under the server's upload limits (nginx often allows 1 MB, PHP 2 MB) and the
// website loads them quickly. Small pictures and GIFs (which may be animated)
// are sent unchanged, and so is any picture the browser cannot read.

const MAX_SIDE = 1600; // px, longest side
const TARGET_BYTES = 900 * 1024;

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
  img.src = url;
});

const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };

export const shrinkImage = async (file) => {
  if (!file || !file.type?.startsWith('image/') || file.type === 'image/gif') return file;

  let img;
  try {
    img = await loadImage(file);
  } catch {
    return file;
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale === 1 && file.size <= TARGET_BYTES) return file;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');

  // JPEG stays JPEG; PNG/WebP become WebP, which keeps transparency.
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let blob = null;
  for (const quality of [0.85, 0.75, 0.65]) {
    blob = await canvasToBlob(canvas, type, quality);
    if (blob && blob.size <= TARGET_BYTES) break;
  }
  if (!blob || blob.size >= file.size) return file;

  // Browsers without WebP encoding hand back a PNG; name the file after what it really is.
  const extension = EXTENSIONS[blob.type] || 'jpg';
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'picture'}.${extension}`;
  return new File([blob], name, { type: blob.type, lastModified: Date.now() });
};
