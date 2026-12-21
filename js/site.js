// Shared header/footer + data loading for every public page.
(function () {
  const page = document.body.dataset.page || "";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => (n == null || n === "" ? "" : "$" + Number(n).toLocaleString("en-US"));
  // dimensions are stored as one string, width x height: 24" x 30" (inches) or 2' x 3' (feet). Older "24 x 30 in" / cm still parse.
  const num = (n) => String(+(+n).toFixed(2));
  function dims(str) {
    const m = /(\d+(?:\.\d+)?)\s*(["'\u2033\u2032]|in|ft|cm)?\s*(?:x|\u00d7|by)\s*(\d+(?:\.\d+)?)\s*(["'\u2033\u2032]|in(?:ches)?|ft|feet|cm)?/i.exec(str || "");
    if (!m) return null;
    const u = (m[4] || m[2] || "in").toLowerCase(), a = +m[1], b = +m[3];
    const unit = /^(ft|feet|'|\u2032)$/.test(u) ? "ft" : u === "cm" ? "cm" : "in";
    const k = unit === "ft" ? 12 : unit === "cm" ? 1 / 2.54 : 1;
    const label = unit === "ft" ? `${num(a)}' \u00d7 ${num(b)}'` : unit === "cm" ? `${num(a)} \u00d7 ${num(b)} cm` : `${num(a)}" \u00d7 ${num(b)}"`;
    return { w: a * k, h: b * k, label, unit, a, b };
  }
  const dimStr = (a, b, unit) => (a > 0 && b > 0 ? (unit === "ft" ? `${num(a)}' x ${num(b)}'` : `${num(a)}" x ${num(b)}"`) : "");
  window.G = { esc, money, dims, dimStr };

  const base = document.documentElement.dataset.base || ""; // "" at site root
  const get = (p) => fetch(base + p + "?v=" + Date.now()).then((r) => r.json());

  G.load = async function () {
    const [site, works] = await Promise.all([get("data/site.json"), get("data/artworks.json")]);
    G.site = site;
    G.works = works.filter((w) => !w.hidden).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    return { site, works: G.works };
  };

  G.chrome = function (site) {
    document.title = (document.body.dataset.title ? document.body.dataset.title + " | " : "") + site.name;
    const link = (href, label, key) => `<a href="${base}${href}"${page === key ? ' aria-current="page"' : ""}>${label}</a>`;
    document.getElementById("hdr").innerHTML = `
      <div class="wrap site-header">
        <a class="logo" href="${base}index.html">${esc(site.name)}</a>
        <nav class="nav" aria-label="Main">
          ${link("index.html", "Home", "home")}
          ${link("works.html", "Works", "works")}
          ${link("for-sale.html", "For Sale", "for-sale")}
          ${link("about.html", "About", "about")}
          ${link("contact.html", "Contact", "contact")}
        </nav>
      </div>`;
    const year = new Date().getFullYear();
    document.getElementById("ftr").innerHTML = `
      <div class="wrap"><div class="site-footer">
        <span>&copy; ${year} ${esc(site.name)}. All rights reserved.</span>
        <span class="links">
          ${site.instagram ? `<a href="${esc(site.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ""}
          <a href="${base}admin/" rel="nofollow">Admin</a>
        </span>
      </div></div>`;

    // If the admin is logged in on this browser, load pinpoint editing.
    if (localStorage.getItem("gallery-token") && !location.pathname.includes("/admin/")) {
      const el = document.createElement("script");
      el.type = "module"; el.src = base + "js/pinpoint.js?v=20261220b";
      document.body.appendChild(el);
    }
  };

  G.card = (w) => `
    <a class="card" href="work.html?w=${encodeURIComponent(w.slug)}">
      <div class="frame"><img loading="lazy" src="${esc(w.thumb || w.image)}" alt="${esc(w.title)}"></div>
      <div class="cap">
        <span class="t">${esc(w.title)}</span>
        <span class="m">${esc([w.medium, w.year].filter(Boolean).join(", "))}</span>
        <span class="p">${w.sold ? '<span class="sold">Sold</span>' : esc(money(w.price))}</span>
      </div>
    </a>`;
})();
