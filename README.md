# Gallery

Minimal art gallery site (Artlogic "Aperture" look). 100% GitHub: static files on GitHub Pages, no database and no other host. The admin page commits her uploads and change requests into the repo; a nightly Claude cloud task crops photos, writes descriptions, applies the edits and pushes.

```
index.html works.html work.html about.html contact.html   public pages (read data/*.json)
admin/index.html     her login: upload art, request edits, see what the run did
js/gh.js             GitHub client + password login (unlocks data/login.json)
js/pinpoint.js       "Pinpoint a change" box tool, shows on every page while logged in
data/artworks.json   the works on the site   (nightly run edits)
data/site.json       name, email, instagram, about text, repo, contact form URL
data/activity.json   what the nightly run did (shown in admin > Activity)
inbox/ queue/        uploads and change requests waiting for the run
scripts/process-image.py   crop + resize         scripts/make-login.mjs   builds data/login.json
docs/nightly-run.md  the nightly task's prompt
```

Preview locally: `python3 -m http.server 8080` here, open http://localhost:8080.

## Setup (one time)

1. **Repo + Pages.** Create a GitHub repo (public: Pages is free for public repos), push this folder, Settings > Pages > Source: **GitHub Actions** (the workflow in `.github/workflows/deploy.yml` publishes the site on every push to `main`, stamps every CSS/JS URL with the commit id so browsers never show stale files, and leaves `inbox/`, `queue/`, `scripts/` and `docs/` out of the published site). Set `"repo": "owner/name"` and her name/email/about in `data/site.json`.
2. **Admin token.** GitHub > Settings > Developer settings > Fine-grained tokens > new: only this repository, permission **Contents: Read and write**, no expiry (or a year). Then lock it under a password she picks (12+ characters, it is the only thing protecting the site):
   `GITHUB_TOKEN=github_pat_... node scripts/make-login.mjs "her password"`. Commit `data/login.json`.
3. **Contact form (optional).** Make a free Formspree form pointed at her email and put its URL in `contactForm` in `data/site.json`. Without it the form opens her email app instead.
4. **Nightly run.** Create a Claude cloud scheduled task on the repo, daily early morning, with the prompt in `docs/nightly-run.md`, allowed to push to `main`. No secrets needed.

## Using it
Footer of any page, "Admin" link next to the copyright, enter the password. **Add art** uploads photos (all fields optional). **Edit site** and the **Pinpoint a change** button (bottom right of every page while logged in) file requests. Everything shows up on the site after the next morning's run; **Activity** shows what it did.

Security note: the token is encrypted with her password and can only touch this repo's files. A weak password could be guessed offline from the public `login.json`, so use a long one. To lock everyone out, revoke the token in GitHub.
