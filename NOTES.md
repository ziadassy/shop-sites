# Notes for whoever works on this repo next

## How this site is deployed

The live site is GitHub Pages, built from `main`. There is no build step: the HTML, CSS, JS
and images in this repo are the site.

Deploys are done through the GitHub file editor, one file per commit:

1. Open `https://github.com/ziadassy/shop-sites/edit/main/<path>`
2. Find the editor box and replace its whole content with the file you built and checked locally
3. Click **Commit changes...**, then **Commit changes** in the dialog
4. **Check the live URL**, not the commit

Do not use **Add file → Upload files** to overwrite an existing file: GitHub renames the upload
instead of replacing it, which is how this repo ended up with `index (5).html` and
`index (6).html` copies of the same page. Upload is only for files that do not exist yet
(it is the only way to add binary files such as the fonts).

## The mistake that cost a live regression

The local clone and the published site drift apart when you deploy through the editor: the
editor commits to the remote, but a local `git clone` keeps pointing at whatever it fetched
last. In this repo that meant the local copy was many commits behind the live site.

Someone then ran `git checkout -- gym barber` to undo one experiment. That did not "undo the
experiment", it rewound those files to a version from hours earlier, silently removing the
WhatsApp removal and the theme toggle from every page. The next edits were made on top of that
old version and deployed, so **old pages were published over correct ones** for about 20
minutes.

Rules that follow from it:

- Run `git fetch origin` and check `git log origin/main` before any `git checkout -- <paths>`
  in this repo. If the live site was last changed through the editor, the local tree is stale.
- Treat the live URL as the source of truth. Verify the served page, not the commit message.
- After a deploy, confirm the three invariants on every page you touched: no `wa.me` links, the
  theme toggle present, and the correct brand name and address.

## Things worth knowing

- The demos are Arabic RTL and self-contained. `assets/base.css` is the shared design system;
  each site has its own `theme.css` with its palette and its light-theme overrides.
- Cairo is vendored in `assets/fonts/` (`cairo-g0..2.woff2` are the exact files Google Fonts
  serves). The pages make no third-party font request; do not add the Google Fonts `<link>` back.
  Pages set `font-src 'self'` in their CSP, so a new third-party font would need a CSP change too.
- The theme toggle writes to `localStorage` under the key in `data-theme-key` on `<html>`
  (`pz` for the gym, `ostaa` for the barber). Dark is the default; `data-theme="light"` is the
  alternative.
- Images are credited in `CREDITS.md`. Every image in the repo must have a row there. The
  koshary photos are still used by `/for/sovrano-restaurant-cafe/`, so they stay credited.
- Phone numbers and addresses on the demo sites are placeholders, except where a real client's
  details have been put in (the barber site currently carries the client's name, logo and area).
