#!/usr/bin/env node
// Locks a GitHub token under her password -> data/login.json (safe to commit; useless without the password).
//   GITHUB_TOKEN=github_pat_xxx node scripts/make-login.mjs "her chosen password"
import { webcrypto as c } from "node:crypto";
import { writeFileSync } from "node:fs";
const [pw] = process.argv.slice(2), tok = process.env.GITHUB_TOKEN;
if (!pw || !tok) { console.error('usage: GITHUB_TOKEN=... node scripts/make-login.mjs "password"'); process.exit(1); }
if (pw.length < 12) { console.error("Use a password of 12+ characters: anyone can download login.json and guess offline."); process.exit(1); }
const b = (u) => Buffer.from(u).toString("base64"), iter = 600000;
const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
const km = await c.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
const k = await c.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = await c.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(tok));
writeFileSync(new URL("../data/login.json", import.meta.url), JSON.stringify({ salt: b(salt), iv: b(iv), ct: b(ct), iter }));
console.log("wrote data/login.json");
