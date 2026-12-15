# Hosting and your own domain

Repository: https://github.com/discepoli/pjdotcom

Default site address: https://discepoli.github.io/pjdotcom/

## Publishing changes

Edit the sources, then either push to `main` or double-click `Publish.app`.
GitHub Actions tests the builder, builds the site, and publishes only `site/`.
The manual, source files, screenshots, and backups are not part of the hosted
website (they are visible in the public repository).

```sh
# either:
git add .
git commit -m "Update site"
git push
# or double-click Publish.app (commits on main if needed, then pushes)
```

`Publish.app` runs `Publish.command`: verifies a local build, commits any local
changes on `main` (prompting for a message, defaulting to `Update site`), pushes,
and otherwise starts the **Deploy site to GitHub Pages** workflow. It opens the
Actions tab so you can watch progress. Prefer the `.app` over the `.command` file
so Otty does not ask “Allow to execute?”.
`Local Publish.app` only rebuilds and opens a local preview at
http://127.0.0.1:8000 — it does not upload anything.
Generated `site/` output is deliberately excluded from version control.

Check deployment progress at https://github.com/discepoli/pjdotcom/actions.

## Connect a domain you own

Replace `example.com` below with your actual domain. Keep your domain registered
where it is; you only need to edit its DNS records.

1. Recommended: verify ownership first in your personal GitHub **Settings → Pages
   → Add a domain** (https://github.com/settings/pages). GitHub provides a TXT
   record to add at your DNS provider. Add it, click **Verify**, and keep that record.
2. Open this repository's **Settings → Pages**:
   https://github.com/discepoli/pjdotcom/settings/pages.
   Under **Custom domain**, enter `example.com` and click **Save**.
   Set this on GitHub before pointing DNS at it.
3. At your domain's DNS provider, add these four **A** records for the root
   (`@`, or a blank host depending on the provider):
   - `185.199.108.153`
   - `185.199.109.153`
   - `185.199.110.153`
   - `185.199.111.153`
4. Add a **CNAME** record with host `www` and target `discepoli.github.io`.
   Do not include `https://` or `/pjdotcom` in the DNS target.
   Remove conflicting web A/AAAA/CNAME records for `@` and `www`; leave unrelated
   records such as email MX/TXT records alone. If using Cloudflare, choose
   **DNS only** while GitHub checks DNS and provisions HTTPS.
5. Wait for the DNS check and certificate to complete (DNS may take up to 24 hours).
   Back in **Settings → Pages**, enable **Enforce HTTPS** when available.
   With both records configured, GitHub redirects `www.example.com` to
   `example.com`. To make `www` the primary address instead, enter
   `www.example.com` in step 2.
6. On the repository's **Actions** tab, open **Deploy site to GitHub Pages** and
   choose **Run workflow → main** after saving the domain. The build reads the
   configured Pages address automatically, so social-preview image URLs use your
   domain. No `CNAME` file is needed with this Actions-based deployment.
7. Check `https://example.com`, `https://www.example.com`, the navigation, and
   press-photo downloads.

For a subdomain only, such as `music.example.com`, set that as the custom domain
in step 2 and add a CNAME for host `music` pointing to `discepoli.github.io`.
You do not need to change the root's A records.

GitHub reference:
https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site
