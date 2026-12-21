// Opens any photo a phone or camera can produce: JPEG, PNG, WebP, and iPhone HEIC/HEIF (converted in the browser when
// the browser cannot read it itself), with the rotation stored in the photo applied.
const HEIC_LIB = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
const IMG_EXT = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;
const HEIC = (f) => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || "");

// some systems give HEIC files an empty type, so go by the file name too
export const isImageFile = (f) => (f.type || "").startsWith("image/") || IMG_EXT.test(f.name || "");

let libPromise = null;
function heicLib() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  return (libPromise ||= new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = HEIC_LIB; s.async = true;
    s.onload = () => (window.heic2any ? res(window.heic2any) : rej(new Error("converter missing")));
    s.onerror = () => { libPromise = null; rej(new Error("The HEIC converter could not be loaded. Check your connection and try again.")); };
    document.head.appendChild(s);
  }));
}

const converted = new WeakMap();                 // File -> JPEG blob, so a HEIC photo is only converted once
async function toJpeg(file) {
  if (converted.has(file)) return converted.get(file);
  const conv = await heicLib();
  const out = await conv({ blob: file, toType: "image/jpeg", quality: 0.92 });
  const blob = Array.isArray(out) ? out[0] : out;
  converted.set(file, blob); return blob;
}

// -> ImageBitmap, upright. Throws an Error with a plain-language message.
export async function loadBitmap(file) {
  const open = (b, opt = {}) => createImageBitmap(b, { imageOrientation: "from-image", ...opt });
  const src = converted.get(file) || file;
  try { return await open(src); } catch (e1) {
    if (HEIC(file) && !converted.has(file)) {
      try { return await open(await toJpeg(file)); }
      catch (e2) { throw new Error(/converter|connection/i.test(e2.message) ? e2.message : "That iPhone photo could not be converted. Try sharing it as JPEG, or screenshot it."); }
    }
    // very large photos can run out of memory on a phone: decode a smaller copy instead
    try { return await open(src, { resizeWidth: 3000, resizeQuality: "high" }); }
    catch (e3) { throw new Error("That photo could not be opened. Try a JPEG or PNG."); }
  }
}

// a small upright JPEG data URL for previews
export async function previewUrl(file, size = 168) {
  const b = await loadBitmap(file), s = size / Math.min(b.width, b.height);
  const c = document.createElement("canvas"); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
  c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close && b.close();
  return c.toDataURL("image/jpeg", 0.8);
}
