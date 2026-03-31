# Doom ASCII + Pretext

Doom rendered as text characters in the browser. The viewport is resizable and the text grid fills the entire area at any size.

Built with [doom-ascii](https://github.com/wojciech-graj/doom-ascii) (WebAssembly) and [@chenglou/pretext](https://github.com/chenglou/pretext) (monospace text measurement).

## How it works

The game runs as WebAssembly at 80x50 resolution. Each pixel is mapped to an ASCII character, colored by the original pixel's RGB value. Pretext measures the monospace font at startup and computes the exact character dimensions needed to fill the viewport. When you resize the window, only the font size changes — the game resolution stays the same, keeping the UI intact.

## Running locally

```sh
npm install
npm run dev
```

Place `doom1.wad` in the `public/` directory. The shareware WAD is freely available.

## Building

```sh
npm run build
```

To rebuild the WASM (requires [Emscripten](https://emscripten.org)):

```sh
npm run build:wasm
```

## Controls

Arrow keys to move, Space to fire, E to use, comma/period to strafe, Shift to run, 1-7 for weapons, Escape for menu.

## Credits

- [doom-ascii](https://github.com/wojciech-graj/doom-ascii) by Wojciech Graj
- [Pretext](https://github.com/chenglou/pretext) by Cheng Lou
- [doomgeneric](https://github.com/ozkl/doomgeneric)
