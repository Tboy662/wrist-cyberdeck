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

## Stratagem Hero on its own

`web/hero/` is a page with only the minigame, sideways or upright, at `/hero/`. It uses the same code, scores and settings as the app.

## Publish

GitHub Pages serves the `gh-pages` branch, which holds only the contents of `web/`:

    git push origin "$(git subtree split --prefix web main)":gh-pages

## PC program

`pc/` is a separate Rust program for Windows and Linux, with no dependencies. So far it only presses the Up arrow once after a countdown, to learn whether Helldivers 2 accepts key presses from a program. It is not linked to the phone yet.

    cd pc
    cargo test
    cargo run --release
    cargo build --release --target x86_64-pc-windows-gnu       # needs mingw-w64
    cargo build --release --target x86_64-unknown-linux-musl   # runs on any 64-bit Linux

On Linux it adds a virtual keyboard through `/dev/uinput`, which your user must be allowed to open. Steam's controller rules usually allow it. If the program says "no access", check with `ls -l /dev/uinput` and `getfacl /dev/uinput`.

Checked: one press and one release arrive on Linux 6.8 in a virtual machine, and in Notepad under Wine. Not checked: real Windows, CachyOS, or the game.

## Saved settings

Kept in the browser's `localStorage` under `cyberdeck-settings`, as one JSON object. Keys, allowed values and defaults are in `web/settings.js`; anything invalid falls back to its default. Typed commands are never saved.

Left out on purpose: "Keyboard at start", because iOS only opens the keyboard after a tap.

## Done

Terminal, side buttons, extra keys while the on-screen keyboard is open, layout for both ways of turning the phone, loading and error states, command suggestions (`web/suggest.js` holds the list and ranking), settings page, Helldivers stratagem pad (Settings > Helldivers) with the game's icons, Stratagem Hero minigame (rules, guessed numbers and the difficulty ramp in `web/hero-game.js`, high scores in `localStorage` under `cyberdeck-hero-scores`).

## Next

1. Try the PC program's single arrow press in the game. If it works, link the phone to it, so the Helldivers pad can press keys and open by itself when the game runs. `press` and `hold` in `web/helldivers.js` are where it plugs in. Browsers block an https page from talking to a plain http or ws address on the Wi-Fi, so the plan is WebRTC with a QR code.

`web/stratagem-icons.json` holds the game's stratagem icons by code. The art belongs to the makers of Helldivers 2. The SVG files come from github.com/nvigneux/Helldivers-2-Stratagems-icons-svg, with their metadata removed. The game's emblem is left out on purpose. This is a fan project, not connected to the game's makers.

The terminal works on an iPhone 16. Not confirmed there yet: keyboard height, and whether `tel:` without a number opens the Phone app.

## Licenses

v86 BSD-2-Clause, xterm.js MIT, B612 and Oxanium OFL-1.1, stratagem codes MIT (text in `web/stratagems.js`) (texts in `web/vendor/`). The snapshot contains the Linux kernel and BusyBox (GPL-2.0), built from the sources named in `image/build.sh`; `image/bios/` holds SeaBIOS (LGPL-3.0).
