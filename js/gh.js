// Tiny GitHub client for the admin: the repo itself is the backend.
// Login = a password that unlocks a repo-scoped token stored (encrypted) in data/login.json.
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const KEY = "gallery-token";

export const token = () => localStorage.getItem(KEY);
export const logout = () => localStorage.removeItem(KEY);

export async function login(password, base = "") {
  const L = await fetch(base + "data/login.json?v=" + Date.now()).then((r) => (r.ok ? r.json() : null));
  if (!L) throw new Error("Login is not set up yet (data/login.json is missing).");
  const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(L.salt), iterations: L.iter, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  let t;
  try { t = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(L.iv) }, k, unb64(L.ct))); }
  catch { throw new Error("That password is not right."); }
  localStorage.setItem(KEY, t);
}

async function api(repo, path, opt = {}) {
  const r = await fetch(`${localStorage.getItem("gallery-api") || "https://api.github.com"}/repos/${repo}/${path}`, {
    ...opt, headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token(), ...(opt.headers || {}) },
  });
  if (r.status === 401) { logout(); throw new Error("Session expired. Please log in again."); }
  if (!r.ok) throw new Error(`GitHub said ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.status === 204 ? null : r.json();
}

export const list = async (repo, dir) => { try { return await api(repo, `contents/${dir}?ref=main&_=${Date.now()}`); } catch (e) { if (/ 404/.test(e.message)) return []; throw e; } };
export const readJson = async (repo, path) => { const f = await api(repo, `contents/${path}?ref=main&_=${Date.now()}`); return JSON.parse(new TextDecoder().decode(unb64(f.content.replace(/\n/g, "")))); };

// create a new file (never overwrites)
export async function create(repo, path, bytesOrString, message) {
  const u8 = typeof bytesOrString === "string" ? new TextEncoder().encode(bytesOrString) : new Uint8Array(await bytesOrString.arrayBuffer());
  let bin = ""; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return api(repo, `contents/${path}`, { method: "PUT", body: JSON.stringify({ message, content: btoa(bin), branch: "main" }) });
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// read a JSON file together with its sha, and update it (retry on conflicts is the caller's job)
export async function getFile(repo, path) {
  const f = await api(repo, `contents/${path}?ref=main&_=${Date.now()}`);
  return { sha: f.sha, json: JSON.parse(new TextDecoder().decode(unb64(f.content.replace(/\n/g, "")))) };
}
export async function putFile(repo, path, text, sha, message) {
  const u8 = new TextEncoder().encode(text);
  let bin = ""; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return api(repo, `contents/${path}`, { method: "PUT", body: JSON.stringify({ message, content: btoa(bin), sha, branch: "main" }) });
}
