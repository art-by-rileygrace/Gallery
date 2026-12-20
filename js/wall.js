// "See on a wall": hangs the painting, to scale, on a generated room with a chair and a changeable wall colour.
(function () {
  const COLORS = [
    ["White", "#f6f5f2"], ["Warm white", "#efe9de"], ["Greige", "#cfc6b8"], ["Sage", "#b9c4b0"],
    ["Blue grey", "#a9b8c2"], ["Blush", "#e3c9c0"], ["Terracotta", "#c98a6b"], ["Charcoal", "#3c3f44"],
  ];
  const FLOOR_Y = 0.88;      // floor line as a fraction of stage height
  const VIEW_IN = 68;        // inches of wall visible between the floor line and the top of the stage
  const CHAIR_W = 30, CHAIR_H = 35; // inches
  const lastColor = () => localStorage.getItem("gallery-wall") || COLORS[0][1];

  // parse "24 x 30 in" / "24 × 30" / "60 x 90 cm" -> [w, h] in inches
  function sizeIn(w, img) {
    const m = /(\d+(?:\.\d+)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)/i.exec(w.dimensions || "");
    if (m) {
      let a = +m[1], b = +m[2];
      if (/cm/i.test(w.dimensions)) { a /= 2.54; b /= 2.54; }
      // dimensions are usually written height x width or width x height: match the photo's orientation
      const portrait = img.naturalHeight >= img.naturalWidth;
      return { w: portrait ? Math.min(a, b) : Math.max(a, b), h: portrait ? Math.max(a, b) : Math.min(a, b), known: true };
    }
    const r = img.naturalWidth / img.naturalHeight, long = 28;
    return r >= 1 ? { w: long, h: long / r, known: false } : { w: long * r, h: long, known: false };
  }

  const chair = `
  <svg viewBox="0 0 300 360" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="150" cy="352" rx="128" ry="9" fill="rgba(0,0,0,.28)"/>
    <path d="M62 262 L48 350 L62 350 L82 262Z" fill="#8a6a45"/><path d="M238 262 L252 350 L238 350 L218 262Z" fill="#8a6a45"/>
    <path d="M78 262 L74 330 L86 330 L96 262Z" fill="#6f5436"/><path d="M222 262 L226 330 L214 330 L204 262Z" fill="#6f5436"/>
    <rect x="26" y="70" width="248" height="150" rx="46" fill="#c7b69a"/>
    <rect x="44" y="84" width="212" height="128" rx="36" fill="#d6c8ae"/>
    <rect x="8" y="150" width="48" height="112" rx="22" fill="#bfae92"/><rect x="244" y="150" width="48" height="112" rx="22" fill="#bfae92"/>
    <rect x="40" y="196" width="220" height="70" rx="22" fill="#cdbd9f"/>
    <rect x="48" y="200" width="204" height="40" rx="18" fill="#dccfb6"/>
    <path d="M44 214 Q150 232 256 214" stroke="rgba(0,0,0,.12)" stroke-width="2" fill="none"/>
  </svg>`;

  const STYLE = `
.wall-modal { position: fixed; inset: 0; z-index: 9000; background: rgba(20,20,20,.72); display: flex; align-items: center; justify-content: center; padding: 16px; overflow: auto; }
.wall-box { position: relative; background: #fff; width: min(1400px, 100%); padding: 14px 14px 18px; }
.wall-x { position: absolute; right: 6px; top: 0; z-index: 3; background: none; border: 0; font-size: 32px; line-height: 1; cursor: pointer; color: #fff; text-shadow: 0 1px 4px rgba(0,0,0,.5); padding: 6px 10px; }
.wall-stage { position: relative; width: 100%; aspect-ratio: 4 / 3; overflow: hidden; max-height: 80vh; margin: 0 auto; background: #ddd; }
.wall-wall { position: absolute; inset: 0 0 12% 0; transition: background .25s; }
.wall-light { position: absolute; inset: 0 0 12% 0; background: radial-gradient(ellipse at 50% 22%, rgba(255,255,255,.22), transparent 62%), linear-gradient(90deg, rgba(0,0,0,.07), transparent 18%, transparent 82%, rgba(0,0,0,.07)); pointer-events: none; }
.wall-base { position: absolute; left: 0; right: 0; background: rgba(255,255,255,.5); box-shadow: 0 -1px 0 rgba(0,0,0,.12), 0 2px 3px rgba(0,0,0,.18); }
.wall-floor { position: absolute; left: 0; right: 0; bottom: 0; height: 12%; background: repeating-linear-gradient(90deg, rgba(0,0,0,.07) 0 1px, transparent 1px 11%), linear-gradient(#a98159, #8a6541); }
.wall-chair { position: absolute; }
.wall-chair svg { display: block; width: 100%; height: auto; }
.wall-art { position: absolute; display: block; box-shadow: 0 1px 2px rgba(0,0,0,.25), 0 14px 26px -10px rgba(0,0,0,.45); outline: 1px solid rgba(0,0,0,.08); background: #fff; }
.wall-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; }
.wall-sw { display: flex; flex-wrap: wrap; gap: 8px; }
.wall-sw button { width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(0,0,0,.25); cursor: pointer; padding: 0; }
.wall-sw button[aria-pressed="true"] { outline: 2px solid #111; outline-offset: 2px; }
.wall-custom { display: flex; align-items: center; gap: 8px; }
.wall-custom input { width: 38px; height: 30px; padding: 0; border: 1px solid #bbb; background: none; cursor: pointer; }
.wall-note { margin: 10px 0 0; font-size: 13px; color: var(--mute); }
@media (max-width: 800px) { .wall-stage { aspect-ratio: 4 / 5; max-height: 70vh; } }
`;
  function addStyle() {
    if (document.getElementById("wall-css")) return;
    const s = document.createElement("style"); s.id = "wall-css"; s.textContent = STYLE; document.head.appendChild(s);
  }

  function open(w) {
    addStyle();
    const bg = document.createElement("div");
    bg.className = "wall-modal";
    bg.innerHTML = `
      <div class="wall-box" role="dialog" aria-modal="true" aria-label="See ${G.esc(w.title)} on a wall">
        <button class="wall-x" aria-label="Close">&times;</button>
        <div class="wall-stage" id="ws">
          <div class="wall-wall"></div><div class="wall-light"></div>
          <div class="wall-base"></div><div class="wall-floor"></div>
          <div class="wall-chair">${chair}</div>
          <img class="wall-art" alt="${G.esc(w.title)}" src="${G.esc(w.image)}">
        </div>
        <div class="wall-bar">
          <div class="wall-sw" role="group" aria-label="Wall colour"></div>
          <label class="wall-custom">Custom <input type="color" aria-label="Custom wall colour"></label>
        </div>
        <p class="wall-note" id="wn"></p>
      </div>`;
    document.body.appendChild(bg);
    document.body.style.overflow = "hidden";
    const stage = bg.querySelector("#ws"), art = bg.querySelector(".wall-art"), ch = bg.querySelector(".wall-chair");
    const wallEl = bg.querySelector(".wall-wall"), sw = bg.querySelector(".wall-sw"), custom = bg.querySelector("input[type=color]");
    const close = () => { bg.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); ro.disconnect(); };
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
    bg.querySelector(".wall-x").onclick = close;

    function setColor(c) {
      wallEl.style.background = c; custom.value = c; localStorage.setItem("gallery-wall", c);
      for (const b of sw.children) b.setAttribute("aria-pressed", String(b.dataset.c === c));
    }
    sw.innerHTML = COLORS.map(([n, c]) => `<button type="button" title="${n}" aria-label="${n}" data-c="${c}" style="background:${c}"></button>`).join("");
    sw.addEventListener("click", (e) => { const c = e.target.dataset.c; if (c) setColor(c); });
    custom.addEventListener("input", () => setColor(custom.value));

    let size;
    function layout() {
      if (!size) return;
      const W = stage.clientWidth, H = stage.clientHeight;
      const ppi = (FLOOR_Y * H) / VIEW_IN;               // pixels per inch
      const floorY = FLOOR_Y * H;
      let pw = size.w, ph = size.h;
      const fit = Math.min(1, (W * 0.62) / (pw * ppi), 30 / ph);   // never wider than 62% of the view or taller than 30in
      pw *= fit; ph *= fit;
      const chairTop = CHAIR_H + 7;                      // keep the art at least 8in above the chair back
      const centre = Math.max(53, chairTop + ph / 2);    // hung at about eye level (53in to the centre)
      const topIn = Math.min(centre + ph / 2, VIEW_IN - 2);
      const cx = W / 2;
      Object.assign(art.style, { width: pw * ppi + "px", height: ph * ppi + "px", left: cx - (pw * ppi) / 2 + "px", top: floorY - topIn * ppi + "px" });
      Object.assign(ch.style, { width: CHAIR_W * ppi + "px", left: cx - (CHAIR_W * ppi) / 2 + "px", top: floorY - CHAIR_H * ppi + H * 0.035 + "px" });
      bg.querySelector(".wall-base").style.height = 4 * ppi + "px";
      bg.querySelector(".wall-base").style.bottom = H - floorY + "px";
    }
    const ro = new ResizeObserver(layout); ro.observe(stage);
    const ready = () => {
      size = sizeIn(w, art);
      bg.querySelector("#wn").textContent = size.known
        ? `Shown to scale: ${w.dimensions}.`
        : "Size not listed, so it is shown about 28 in on its long side. Ask about the actual size.";
      layout();
    };
    art.complete && art.naturalWidth ? ready() : art.addEventListener("load", ready);
    setColor(lastColor());
    bg.querySelector(".wall-x").focus();
  }
  window.G = window.G || {};
  G.wall = open;
})();
