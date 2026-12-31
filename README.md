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
- The colors are CSS variables at the top of `web/style.css`; the terminal reads them too.

## Publish

GitHub Pages serves the `gh-pages` branch, which holds only the contents of `web/`:

    git push origin "$(git subtree split --prefix web main)":gh-pages

## Saved settings

Kept in the browser's `localStorage` under `cyberdeck-settings`, as one JSON object. Keys, allowed values and defaults are in `web/settings.js`; anything invalid falls back to its default. Typed commands are never saved.

The game's icons are not in this repository. Settings > Helldivers > Load icon file takes a JSON file of up to 2 MB, `{"type": "cyberdeck-icons", "icons": {"udrlu": "<svg ...>"}}`, keyed by stratagem code, and keeps it in `localStorage` under `cyberdeck-icons`.

Left out on purpose: "Keyboard at start", because iOS only opens the keyboard after a tap.

## Done

Terminal, side buttons, extra keys while the on-screen keyboard is open, layout for both ways of turning the phone, loading and error states, command suggestions (`web/suggest.js` holds the list and ranking), settings page, Helldivers stratagem pad (Settings > Helldivers) with optional icons.

## Next

1. A PC program, so the Helldivers pad can press keys on Windows and Linux and open by itself when the game runs. `press` and `hold` in `web/helldivers.js` are where it plugs in. Browsers block an https page from talking to a plain http or ws address on the Wi-Fi, so that link needs planning first.

The game's icons and emblem belong to its makers and are left out of this public repository on purpose.

The terminal works on an iPhone 16. Not confirmed there yet: keyboard height, and whether `tel:` without a number opens the Phone app.

## Licenses

v86 BSD-2-Clause, xterm.js MIT, B612 and Oxanium OFL-1.1, stratagem codes MIT (text in `web/stratagems.js`) (texts in `web/vendor/`). The snapshot contains the Linux kernel and BusyBox (GPL-2.0), built from the sources named in `image/build.sh`; `image/bios/` holds SeaBIOS (LGPL-3.0).
