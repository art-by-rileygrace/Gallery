// Shared header/footer + data loading for every public page.
(function () {
  const page = document.body.dataset.page || "";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => (n == null || n === "" ? "" : "$" + Number(n).toLocaleString("en-US"));
  window.G = { esc, money };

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
