// Photo editor for the admin: crop, rotate, straighten, filters, lighting. Everything happens in the browser on a canvas.
// openPhotoEditor({ title, src, onSave(fullBlob, thumbBlob), onSend(originalBlob, note) })
import { loadBitmap } from "./photoload.js?v=20261220b";
const STYLE = `
@import url("https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&display=swap");
.pe-modal { position: fixed; inset: 0; z-index: 9500; background: rgba(20,20,20,.78); display: flex; align-items: center; justify-content: center; padding: 14px; font-family: Barlow, sans-serif; }
.pe-box { background: #fff; font-weight: 500; width: min(1180px, 100%); max-height: 100%; overflow: auto; display: grid; grid-template-columns: minmax(0, 1fr) 320px; }
.pe-view { padding: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #f1f1f1; min-height: 320px; }
.pe-wrap { position: relative; display: inline-block; line-height: 0; touch-action: none; user-select: none; }
.pe-wrap canvas { display: block; max-width: 100%; max-height: 66vh; background: #fff; }
.pe-crop { position: absolute; border: 2px solid #fff; outline: 1px solid #111; box-shadow: 0 0 0 9999px rgba(255,255,255,.62); cursor: move; box-sizing: border-box; }
.pe-crop i { position: absolute; width: 16px; height: 16px; background: #fff; border: 2px solid #111; box-sizing: border-box; }
.pe-crop i[data-h="nw"] { left: -9px; top: -9px; cursor: nwse-resize; } .pe-crop i[data-h="ne"] { right: -9px; top: -9px; cursor: nesw-resize; }
.pe-crop i[data-h="sw"] { left: -9px; bottom: -9px; cursor: nesw-resize; } .pe-crop i[data-h="se"] { right: -9px; bottom: -9px; cursor: nwse-resize; }
.pe-crop i[data-h="n"] { left: calc(50% - 8px); top: -9px; cursor: ns-resize; } .pe-crop i[data-h="s"] { left: calc(50% - 8px); bottom: -9px; cursor: ns-resize; }
.pe-crop i[data-h="w"] { top: calc(50% - 8px); left: -9px; cursor: ew-resize; } .pe-crop i[data-h="e"] { top: calc(50% - 8px); right: -9px; cursor: ew-resize; }
.pe-side { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 18px; font-size: 15px; font-weight: 500; color: #111; background: #fff; }
.pe-side h3 { margin: 0; font: 600 18px "Barlow Condensed", sans-serif; letter-spacing: .2em; text-transform: uppercase; color: #000; }
.pe-side h4 { margin: 0 0 8px; font: 600 13px "Barlow Condensed", sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #222; border-bottom: 2px solid #111; padding-bottom: 4px; }
.pe-row { display: flex; flex-wrap: wrap; gap: 8px; }
.pe-b { font: inherit; font-size: 14px; font-weight: 600; padding: 8px 12px; border: 2px solid #444; background: #fff; cursor: pointer; color: #111; border-radius: 2px; }
.pe-b:hover { border-color: #000; background: #eee; } .pe-b.on { background: #111; color: #fff; border-color: #111; } .pe-b[disabled] { opacity: .45; cursor: not-allowed; }
.pe-b.main { background: #111; color: #fff; border-color: #111; padding: 11px 18px; font-size: 15px; }
.pe-b.main:hover { background: #333; }
.pe-sl { display: grid; grid-template-columns: 108px 1fr 38px; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: #111; }
.pe-sl input { width: 100%; accent-color: #111; height: 22px; cursor: pointer; } .pe-sl output { text-align: right; color: #111; font-weight: 600; font-variant-numeric: tabular-nums; }
.pe-side select, .pe-side input[type=text] { font: inherit; font-size: 14px; font-weight: 500; color: #111; padding: 9px; border: 2px solid #444; width: 100%; box-sizing: border-box; background: #fff; }
.pe-side input[type=text]::placeholder { color: #666; }
.pe-msg { font-size: 14px; font-weight: 600; min-height: 20px; color: #111; } .pe-msg.err { color: #b00020; }
.pe-hint { font-size: 14px; font-weight: 500; color: #222; margin: 0; }
.pe-view { background: #e4e4e4; }
.pe-modal label, .pe-modal span, .pe-modal output { font-family: Barlow, system-ui, sans-serif; letter-spacing: 0; text-transform: none; color: #111; }
.pe-sl > span { font-size: 15px; font-weight: 600; }
.pe-sl { grid-template-columns: 120px 1fr 40px; }
.pe-side { font-family: Barlow, system-ui, sans-serif; }
@media (max-width: 860px) { .pe-box { grid-template-columns: 1fr; } .pe-wrap canvas { max-height: 46vh; } }
`;

const DEFAULTS = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, shadows: 0, even: 0, mono: 0 };
const PRESETS = {
  Original: {},
  Auto: { even: 55, contrast: 10, saturation: 6, shadows: 10 },
  Vivid: { contrast: 14, saturation: 30 },
  Soft: { contrast: -12, brightness: 6, saturation: -8 },
  Warm: { warmth: 26 },
  Cool: { warmth: -26 },
  "Black & white": { mono: 1, contrast: 10 },
};
const SLIDERS = [
  ["brightness", "Brightness", -50, 50], ["contrast", "Contrast", -50, 50], ["saturation", "Color", -100, 100],
  ["warmth", "Warmth", -50, 50], ["shadows", "Lift shadows", 0, 100], ["even", "Even lighting", 0, 100],
];
const ASPECTS = [["Free", 0], ["Original", -1], ["Square", 1], ["4 : 5", 4 / 5], ["5 : 4", 5 / 4], ["3 : 4", 3 / 4], ["4 : 3", 4 / 3], ["2 : 3", 2 / 3], ["3 : 2", 3 / 2]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MIN = 0.04;

// draw the source rotated by theta (radians) at `scale`, returning only the `crop` region (normalised to the rotated frame)
function render(bmp, theta, scale, crop) {
  const sw = bmp.width * scale, sh = bmp.height * scale, c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
  const W = sw * c + sh * s, H = sw * s + sh * c;
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(crop.w * W)); cv.height = Math.max(1, Math.round(crop.h * H));
  const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height);
  x.imageSmoothingQuality = "high";
  x.translate(-crop.x * W, -crop.y * H); x.translate(W / 2, H / 2); x.rotate(theta); x.drawImage(bmp, -sw / 2, -sh / 2, sw, sh);
  return { cv, W, H };
}

// per-pixel adjustments, in place
function adjust(cv, p) {
  if (!Object.keys(p).some((k) => p[k])) return;
  const w = cv.width, h = cv.height, ctx = cv.getContext("2d"), img = ctx.getImageData(0, 0, w, h), d = img.data;
  let gw = 0, gh = 0, gain = null;
  if (p.even > 0) {                       // flat-field: divide by a heavily blurred copy so uneven light evens out
    gw = 36; gh = Math.max(4, Math.round(36 * h / w));
    const s = document.createElement("canvas"); s.width = gw; s.height = gh;
    const sx = s.getContext("2d"); sx.imageSmoothingQuality = "high"; sx.drawImage(cv, 0, 0, gw, gh);
    const sd = sx.getImageData(0, 0, gw, gh).data; let L = new Float32Array(gw * gh);
    for (let i = 0; i < L.length; i++) L[i] = 0.3 * sd[i * 4] + 0.59 * sd[i * 4 + 1] + 0.11 * sd[i * 4 + 2];
    for (let pass = 0; pass < 3; pass++) {      // box blur
      const N = new Float32Array(L.length);
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        let t = 0, n = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < gw && yy < gh) { t += L[yy * gw + xx]; n++; } }
        N[y * gw + x] = t / n;
      }
      L = N;
    }
    let mean = 0; for (const v of L) mean += v; mean /= L.length; gain = { L, mean };
  }
  const wm = p.warmth / 250, cf = (() => { const c = p.contrast * 2.5; return (259 * (c + 255)) / (255 * (259 - c)); })();
  const sat = p.mono ? 0 : 1 + p.saturation / 100, lift = p.shadows / 100, bright = p.brightness * 1.5, str = (p.even || 0) / 100;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; let r = d[i], g = d[i + 1], b = d[i + 2];
      if (gain) {                          // bilinear sample of the blurred luminance
        const fx = clamp((x / w) * gw - 0.5, 0, gw - 1), fy = clamp((y / h) * gh - 0.5, 0, gh - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
        const l = gain.L, v = (l[y0 * gw + x0] * (1 - tx) + l[y0 * gw + x1] * tx) * (1 - ty) + (l[y1 * gw + x0] * (1 - tx) + l[y1 * gw + x1] * tx) * ty;
        const k = Math.pow(clamp(gain.mean / Math.max(v, 8), 0.6, 1.8), str); r *= k; g *= k; b *= k;
      }
      if (wm) { r *= 1 + wm; b *= 1 - wm; }
      if (lift) { const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255, a = lift * Math.pow(1 - l, 2) * 70; r += a; g += a; b += a; }
      r += bright; g += bright; b += bright;
      if (cf !== 1) { r = (r - 128) * cf + 128; g = (g - 128) * cf + 128; b = (b - 128) * cf + 128; }
      if (sat !== 1) { const gr = 0.3 * r + 0.59 * g + 0.11 * b; r = gr + (r - gr) * sat; g = gr + (g - gr) * sat; b = gr + (b - gr) * sat; }
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const toBlob = (cv, q = 0.9) => new Promise((r) => cv.toBlob(r, "image/jpeg", q));

export async function openPhotoEditor(opts) {
  if (!document.getElementById("pe-css")) { const s = document.createElement("style"); s.id = "pe-css"; s.textContent = STYLE; document.head.appendChild(s); }
  const bg = document.createElement("div"); bg.className = "pe-modal"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-label", "Edit photo");
  bg.innerHTML = `<div class="pe-box">
    <div class="pe-view"><div class="pe-wrap" id="pewrap"><canvas id="pecv"></canvas><div class="pe-crop" id="pecrop">${["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((h) => `<i data-h="${h}"></i>`).join("")}</div></div>
      <p class="pe-hint" style="margin-top:10px">Drag the box to move it, drag its corners or edges to resize.</p></div>
    <div class="pe-side">
      <h3>Edit photo</h3>
      <div><h4>Photo</h4><div class="pe-row"><button class="pe-b" id="pepick" type="button">Choose a different photo</button></div><input type="file" id="pefile" accept="image/*,.heic,.heif" hidden></div>
      <div><h4>Crop</h4><div class="pe-row" id="peasp"></div></div>
      <div><h4>Rotate</h4><div class="pe-row"><button class="pe-b" id="perl" type="button">&#8634; 90&deg;</button><button class="pe-b" id="perr" type="button">90&deg; &#8635;</button></div>
        <div class="pe-sl" style="margin-top:8px"><span>Straighten</span><input type="range" id="pestr" min="-15" max="15" step="0.1" value="0"><output id="peval">0&deg;</output></div></div>
      <div><h4>Filters</h4><div class="pe-row" id="pefil"></div></div>
      <div><h4>Light &amp; colour</h4><div id="pesl" style="display:grid;gap:7px"></div></div>
      <div class="pe-row"><button class="pe-b" id="pereset" type="button">Reset all</button></div>
      <div><h4>Note for the morning run (optional)</h4><input type="text" id="penote" placeholder="e.g. crop out the table"></div>
      <div class="pe-row" style="margin-top:2px"><button class="pe-b main" id="pesave" type="button">Save to site</button><button class="pe-b" id="pesend" type="button" disabled title="Choose a different photo first">Let the morning run crop it</button><button class="pe-b" id="pecancel" type="button">Cancel</button></div>
      <p class="pe-msg" id="pemsg" role="status"></p>
    </div></div>`;
  document.body.appendChild(bg);
  const $ = (id) => bg.querySelector("#" + id);
  const prevOverflow = document.body.style.overflow; document.body.style.overflow = "hidden";
  const close = () => { document.body.style.overflow = prevOverflow; document.removeEventListener("keydown", onKey); bg.remove(); };
  const onKey = (e) => { if (e.key === "Escape" && !busy) close(); };
  document.addEventListener("keydown", onKey);
  let busy = false;
  const say = (t, err) => { $("pemsg").className = "pe-msg" + (err ? " err" : ""); $("pemsg").textContent = t || ""; };

  // state
  let bmp = null, original = true, rot = 0, straighten = 0, A = 0, crop = { x: 0, y: 0, w: 1, h: 1 }, params = { ...DEFAULTS }, preset = "Original", pw = 1, ph = 1, pending = false;
  const theta = () => ((rot * 90 + straighten) * Math.PI) / 180;

  async function load(blobOrUrl) {
    say("Loading photo\u2026");
    const blob = typeof blobOrUrl === "string" ? await (await fetch(blobOrUrl, { cache: "no-store" })).blob() : blobOrUrl;
    bmp = typeof blobOrUrl === "string" ? await createImageBitmap(blob, { imageOrientation: "from-image" }) : await loadBitmap(blobOrUrl);
    rot = 0; straighten = 0; $("pestr").value = 0; $("peval").textContent = "0\u00b0"; crop = { x: 0, y: 0, w: 1, h: 1 }; A = 0; $("pecrop").style.display = "";
    frame(); if (opts.aspect) setAspect(opts.aspect); else markAspect();
    say(""); redraw();
  }

  function frame() { const sc = Math.min(1, 1000 / Math.max(bmp.width, bmp.height)), r = render(bmp, theta(), sc, { x: 0, y: 0, w: 1, h: 1 }); pw = r.W; ph = r.H; return r; }
  function redraw() {
    if (!bmp || pending) return; pending = true;
    requestAnimationFrame(() => {
      pending = false; const r = frame(); adjust(r.cv, params);
      const cv = $("pecv"); cv.width = r.cv.width; cv.height = r.cv.height; cv.getContext("2d").drawImage(r.cv, 0, 0);
      placeCrop();
    });
  }
  function placeCrop() { const c = $("pecrop").style; c.left = crop.x * 100 + "%"; c.top = crop.y * 100 + "%"; c.width = crop.w * 100 + "%"; c.height = crop.h * 100 + "%"; }

  // aspect buttons
  const markAspect = () => bg.querySelectorAll("#peasp .pe-b").forEach((b) => b.classList.toggle("on", +b.dataset.a === A || (A === 0 && b.dataset.a === "0")));
  $("peasp").innerHTML = ASPECTS.map(([n, v]) => `<button class="pe-b" type="button" data-a="${v}">${n}</button>`).join("");
  function setAspect(v) {
    A = v; markAspect();
    if (A) {                                      // largest box of this shape inside the current one, same centre
      let w = crop.w * pw, h = crop.h * ph; if (w / h > A) w = h * A; else h = w / A;
      const cx = crop.x + crop.w / 2, cy = crop.y + crop.h / 2, nw = w / pw, nh = h / ph;
      crop = { x: clamp(cx - nw / 2, 0, 1 - nw), y: clamp(cy - nh / 2, 0, 1 - nh), w: nw, h: nh }; placeCrop();
    }
  }
  $("peasp").onclick = (e) => { const b = e.target.closest("button"); if (!b || !bmp) return; let v = +b.dataset.a; if (v === -1) v = pw / ph; setAspect(v); };
  markAspect();

  // dragging the crop box
  let drag = null;
  $("pecrop").addEventListener("pointerdown", (e) => {
    e.preventDefault(); const h = e.target.dataset.h || "move", r = $("pecv").getBoundingClientRect();
    drag = { h, x: e.clientX, y: e.clientY, c: { ...crop }, rw: r.width, rh: r.height }; $("pecrop").setPointerCapture(e.pointerId);
  });
  $("pecrop").addEventListener("pointermove", (e) => {
    if (!drag) return; const dx = (e.clientX - drag.x) / drag.rw, dy = (e.clientY - drag.y) / drag.rh, c0 = drag.c;
    if (drag.h === "move") { crop = { ...c0, x: clamp(c0.x + dx, 0, 1 - c0.w), y: clamp(c0.y + dy, 0, 1 - c0.h) }; placeCrop(); return; }
    let x0 = c0.x, y0 = c0.y, x1 = c0.x + c0.w, y1 = c0.y + c0.h; const h = drag.h;
    if (h.includes("w")) x0 = clamp(x0 + dx, 0, x1 - MIN); if (h.includes("e")) x1 = clamp(x1 + dx, x0 + MIN, 1);
    if (h.includes("n")) y0 = clamp(y0 + dy, 0, y1 - MIN); if (h.includes("s")) y1 = clamp(y1 + dy, y0 + MIN, 1);
    if (A) {
      if (h === "n" || h === "s") { const nw = ((y1 - y0) * ph * A) / pw, cx = (x0 + x1) / 2; x0 = cx - nw / 2; x1 = cx + nw / 2; }
      else { const nh = ((x1 - x0) * pw) / A / ph; if (h.includes("n")) y0 = y1 - nh; else if (h.includes("s")) y1 = y0 + nh; else { const cy = (y0 + y1) / 2; y0 = cy - nh / 2; y1 = cy + nh / 2; } }
      if (x0 < -1e-6 || y0 < -1e-6 || x1 > 1 + 1e-6 || y1 > 1 + 1e-6) return;     // would leave the photo: ignore this move
    }
    crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; placeCrop();
  });
  const endDrag = () => { drag = null; }; $("pecrop").addEventListener("pointerup", endDrag); $("pecrop").addEventListener("pointercancel", endDrag);

  // rotate / straighten (resets the crop, since the frame changes)
  const resetCrop = () => { crop = { x: 0, y: 0, w: 1, h: 1 }; if (opts.aspect && A) { const keep = A; frame(); setAspect(keep); } };
  $("perl").onclick = () => { rot = (rot + 3) % 4; resetCrop(); redraw(); };
  $("perr").onclick = () => { rot = (rot + 1) % 4; resetCrop(); redraw(); };
  $("pestr").oninput = (e) => { straighten = +e.target.value; $("peval").textContent = straighten.toFixed(1).replace(/\.0$/, "") + "\u00b0"; resetCrop(); redraw(); };

  // filters and sliders
  $("pefil").innerHTML = Object.keys(PRESETS).map((n) => `<button class="pe-b" type="button" data-f="${n}">${n}</button>`).join("");
  const markPreset = () => bg.querySelectorAll("#pefil .pe-b").forEach((b) => b.classList.toggle("on", b.dataset.f === preset));
  $("pesl").innerHTML = SLIDERS.map(([k, n, lo, hi]) => `<label class="pe-sl"><span>${n}</span><input type="range" data-k="${k}" min="${lo}" max="${hi}" value="0"><output>0</output></label>`).join("");
  const syncSliders = () => bg.querySelectorAll("#pesl input").forEach((i) => { i.value = params[i.dataset.k]; i.nextElementSibling.textContent = params[i.dataset.k]; });
  $("pefil").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; preset = b.dataset.f; params = { ...DEFAULTS, ...PRESETS[preset] }; markPreset(); syncSliders(); redraw(); };
  $("pesl").oninput = (e) => { const k = e.target.dataset.k; if (!k) return; params[k] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value; preset = ""; markPreset(); redraw(); };
  $("pereset").onclick = () => { params = { ...DEFAULTS }; preset = "Original"; rot = 0; straighten = 0; $("pestr").value = 0; $("peval").textContent = "0\u00b0"; resetCrop(); setAspect(opts.aspect || 0); markPreset(); syncSliders(); redraw(); };
  markPreset();

  // choose a different photo
  $("pepick").onclick = () => $("pefile").click();
  $("pefile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { await load(f); original = false; $("pesend").disabled = false; $("pesend").title = ""; } catch (err) { say(err.message || "That file could not be opened as a photo.", true); }
  };

  const setBusy = (b) => { busy = b; bg.querySelectorAll("button").forEach((x) => { x.disabled = b || (x.id === "pesend" && original); }); };
  $("pecancel").onclick = () => { if (!busy) close(); };
  bg.addEventListener("mousedown", (e) => { if (e.target === bg && !busy) close(); });

  $("pesave").onclick = async () => {
    if (!bmp) { say("Choose a photo first.", true); return; } setBusy(true); say("Saving\u2026");
    try {
      const long = Math.max(bmp.width, bmp.height), th = theta();
      const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
      const Wn = bmp.width * c + bmp.height * s, Hn = bmp.width * s + bmp.height * c;
      const scale = Math.min(1, (opts.maxSide || 2000) / Math.max(crop.w * Wn, crop.h * Hn));       // long side of the result is capped
      const { cv } = render(bmp, th, scale, crop); adjust(cv, params);
      const tw = Math.min(800, cv.width), thumb = document.createElement("canvas"); thumb.width = tw; thumb.height = Math.round((cv.height * tw) / cv.width);
      const tx = thumb.getContext("2d"); tx.imageSmoothingQuality = "high"; tx.drawImage(cv, 0, 0, thumb.width, thumb.height);
      await opts.onSave(await toBlob(cv, 0.9), await toBlob(thumb, 0.85)); close();
    } catch (err) { say("Did not save: " + err.message, true); setBusy(false); }
  };
  $("pesend").onclick = async () => {
    if (!bmp || original) return; setBusy(true); say("Sending\u2026");
    try {
      const sc = Math.min(1, 2800 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
      cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
      await opts.onSend(await toBlob(cv, 0.9), $("penote").value.trim()); close();
    } catch (err) { say("Did not send: " + err.message, true); setBusy(false); }
  };

  if (!opts.onSend) $("pesend").style.display = "none"; if (!opts.onSend) bg.querySelector("#penote").closest("div").style.display = "none";
  if (opts.maxSide) opts.maxSide = +opts.maxSide;
  if (!opts.src) { $("pecrop").style.display = "none"; say("Choose a photo to begin."); setTimeout(() => $("pepick").focus(), 0); return; }
  try { await load(opts.src); } catch (err) { say("Could not load the current photo: " + err.message, true); }
}
