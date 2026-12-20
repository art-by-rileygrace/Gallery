// Pinpoint editing. Loaded on every public page only when the admin is logged in (see site.js).
// Draw a box over any part of the page, describe the change, and it is filed for the morning run.
import * as gh from "./gh.js?v=20261220b";
const base = document.documentElement.dataset.base || "";
const site = await fetch(base + "data/site.json").then((r) => r.json());
if (gh.token() && site.repo) init();

function init() {
  const css = document.createElement("style");
  css.textContent = `
  #pp-bar{position:fixed;right:18px;bottom:18px;z-index:9998;display:flex;gap:8px;font:300 13px "Barlow Condensed",sans-serif;letter-spacing:.2em;text-transform:uppercase}
  #pp-bar button{border:1px solid #111;background:#111;color:#fff;padding:10px 16px;cursor:pointer;font:inherit;letter-spacing:inherit}
  #pp-bar button.g{background:#fff;color:#111}
  #pp-over{position:fixed;inset:0;z-index:9997;cursor:crosshair;background:rgba(0,0,0,.08)}
  #pp-over .hint{position:absolute;top:14px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:8px 16px;font:300 13px "Barlow Condensed",sans-serif;letter-spacing:.2em;text-transform:uppercase}
  #pp-box{position:fixed;border:2px solid #d9362b;background:rgba(217,54,43,.12);z-index:9999;pointer-events:none}
  #pp-modal{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:20px}
  #pp-modal form{background:#fff;padding:28px;width:min(480px,100%)}
  #pp-modal textarea{width:100%;min-height:110px;border:1px solid #ccc;padding:10px;font:300 16px Barlow,sans-serif;margin:8px 0 16px}
  #pp-modal p{margin:0 0 6px;font-size:14px;color:#666}`;
  document.head.appendChild(css);

  const bar = document.createElement("div");
  bar.id = "pp-bar";
  bar.innerHTML = `<button id="pp-go">Pinpoint a change</button><button class="g" onclick="location.href='${base}admin/'">Admin</button>`;
  document.body.appendChild(bar);
  bar.querySelector("#pp-go").onclick = start;

  function start() {
    const over = document.createElement("div");
    over.id = "pp-over";
    over.innerHTML = `<div class="hint">Drag a box around what you want changed &middot; Esc to cancel</div>`;
    document.body.appendChild(over);
    let x0, y0, box;
    const end = () => { over.remove(); box?.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => e.key === "Escape" && end();
    document.addEventListener("keydown", esc);
    over.onpointerdown = (e) => {
      x0 = e.clientX; y0 = e.clientY;
      box = document.createElement("div"); box.id = "pp-box"; document.body.appendChild(box);
      over.setPointerCapture(e.pointerId);
    };
    over.onpointermove = (e) => {
      if (!box) return;
      Object.assign(box.style, { left: Math.min(x0, e.clientX) + "px", top: Math.min(y0, e.clientY) + "px", width: Math.abs(e.clientX - x0) + "px", height: Math.abs(e.clientY - y0) + "px" });
    };
    over.onpointerup = (e) => {
      const r = { x: Math.min(x0, e.clientX), y: Math.min(y0, e.clientY), w: Math.abs(e.clientX - x0), h: Math.abs(e.clientY - y0) };
      over.remove(); document.removeEventListener("keydown", esc);
      if (r.w < 8 || r.h < 8) { box?.remove(); return; }
      ask(describe(r), box);
    };
  }

  // Record where the box is and what is inside it, so the morning run can find the right element.
  function describe(r) {
    const els = [...document.body.querySelectorAll("*")].filter((el) => {
      if (el.closest("#pp-bar,#pp-modal,#pp-box,#pp-over,script,style")) return false;
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return false;
      const ix = Math.min(b.right, r.x + r.w) - Math.max(b.left, r.x), iy = Math.min(b.bottom, r.y + r.h) - Math.max(b.top, r.y);
      return ix > 0 && iy > 0 && (ix * iy) / (r.w * r.h) > 0.04 && b.width * b.height < innerWidth * innerHeight * 0.9;
    }).slice(0, 14);
    let heading = "";
    for (const h of document.querySelectorAll("h1,h2,h3,.sec-title,.page-title")) { if (h.getBoundingClientRect().top <= r.y + 4) heading = h.textContent.trim(); }
    const lines = els.map((el) => {
      const t = (el.childElementCount ? "" : el.textContent || el.getAttribute("alt") || "").trim().slice(0, 80);
      return `<${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? ' class="' + el.className.slice(0, 60) + '"' : ""}${el.id ? ' id="' + el.id + '"' : ""}>${t ? " " + t : ""}${el.tagName === "IMG" ? " src=" + el.getAttribute("src") : ""}`;
    });
    return `[Pinned area]\npage: ${location.pathname.replace(/.*\/gallery\//, "/")}${location.search}\nscreen: ${innerWidth}x${innerHeight}\nbox: x=${Math.round(r.x)} y=${Math.round(r.y)} w=${Math.round(r.w)} h=${Math.round(r.h)}\nnearest heading: ${heading}\nelements:\n${lines.join("\n")}`;
  }

  function ask(pinned, box) {
    const m = document.createElement("div");
    m.id = "pp-modal";
    m.innerHTML = `<form><p>What should change in the boxed area?</p><textarea required autofocus></textarea>
      <div style="display:flex;gap:10px"><button class="btn" type="submit">Save request</button><button class="btn ghost" type="button" id="pp-x">Cancel</button></div>
      <p id="pp-msg" style="margin-top:12px"></p></form>`;
    document.body.appendChild(m);
    const close = () => { m.remove(); box?.remove(); };
    m.querySelector("#pp-x").onclick = close;
    m.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const id = gh.uid();
        await gh.create(site.repo, `queue/${id}.json`, JSON.stringify({ id, created: new Date().toISOString(), request: m.querySelector("textarea").value.trim(), pinned }, null, 2), "Change request");
      } catch (err) { m.querySelector("#pp-msg").textContent = "Did not save: " + err.message; return; }
      m.querySelector("form").innerHTML = "<p style='font-size:16px;color:#111'>Saved. It will be made in the morning run.</p>";
      setTimeout(close, 1400);
    };
  }
}
