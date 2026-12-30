# Wrist cyberdeck web app

A small Linux that runs inside the web page on an iPhone 16 worn on the forearm, plus buttons that open Phone, Maps and Messages. No server and no account: everything runs in the browser.

**Out of scope:** internet access from inside Linux, reading your messages, a remote shell.

## Run it

    npm ci
    npm run vendor    # copies the pinned libraries into web/vendor
    npm start         # http://localhost:8080
    npm test          # needs Google Chrome; set CHROME_PATH if it is elsewhere

On a phone it must be served over **https**. iOS 27 turns off fast WebAssembly on plain http pages, which makes Linux far slower.

## How it fits together

- `web/` is the whole app, plain files with no build step. Any static https host can serve it.
- `web/linux.txt` is a saved, already-booted machine (zstd, as base64 text). The page resumes it, so Linux starts quickly.
- `web/machine-config.js` must match the snapshot. Change it, or anything in `image/`, and rebuild the snapshot.
- `image/` builds it: Linux 6.12.60 from source and Alpine 3 from Docker Hub, both pinned by hash.

      image/build.sh && npm run snapshot    # needs docker, gcc, flex, bison, bc, cpio, zstd

- The second serial line carries plain text commands from the page to Linux: `size ROWS COLS`, `time UNIX_SECONDS`, `zone POSIX_TZ`, `start`.
- The colours are CSS variables at the top of `web/style.css`; the terminal reads them too.

## Publish

GitHub Pages serves the `gh-pages` branch, which holds only the contents of `web/`:

    git push origin "$(git subtree split --prefix web main)":gh-pages

## Saved settings

Kept in the browser's `localStorage` under `cyberdeck-settings`, as one JSON object. Keys, allowed values and defaults are in `web/settings.js`; anything invalid falls back to its default. Typed commands are never saved.

Left out on purpose: "Keyboard at start", because iOS only opens the keyboard after a tap.

## Done

Terminal, side buttons, extra keys while the on-screen keyboard is open, layout for both ways of turning the phone, loading and error states, command suggestions (`web/suggest.js` holds the list and ranking), settings page.

## Next

1. Helldivers screen, with its own settings section

The terminal works on an iPhone 16. Not confirmed there yet: keyboard height, and whether `tel:` without a number opens the Phone app.

## Licences

v86 BSD-2-Clause, xterm.js MIT, B612 OFL-1.1 (texts in `web/vendor/`). The snapshot contains the Linux kernel and BusyBox (GPL-2.0), built from the sources named in `image/build.sh`; `image/bios/` holds SeaBIOS (LGPL-3.0).
