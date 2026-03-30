#!/usr/bin/env python3
"""Patch third_party/doom-ascii/src/d_main.c for emscripten_set_main_loop (idempotent)."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / "third_party" / "doom-ascii" / "src" / "d_main.c"
IVIDEO = ROOT / "third_party" / "doom-ascii" / "src" / "i_video.c"

BAD_PREFIX = '#include "d_main.h"\n#ifdef __EMSCRIPTEN__'

EM_INSERT_ANCHOR = """    return (gamestate == GS_LEVEL) && !demoplayback && !advancedemo;
}

//
//  D_DoomLoop
//
void D_DoomLoop (void)
{
"""

EM_BLOCK = """    return (gamestate == GS_LEVEL) && !demoplayback && !advancedemo;
}

#ifdef __EMSCRIPTEN__
#include <emscripten.h>

static void doom_em_step(void)
{
    I_StartFrame();
    TryRunTics();
    S_UpdateSounds(players[consoleplayer].mo);
    if (screenvisible)
        D_Display();
    EM_ASM({
        if (typeof window !== "undefined" && window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent("doom-frame"));
        }
    });
}
#endif

//
//  D_DoomLoop
//
void D_DoomLoop (void)
{
"""

LOOP_OLD = """    while (1)
    {
		// frame syncronous IO operations
		I_StartFrame ();

		TryRunTics (); // will run at least one tic

		S_UpdateSounds (players[consoleplayer].mo);// move positional sounds

		// Update display, next frame, with current state.
		if (screenvisible)
		{
			D_Display ();
		}
    }
"""

LOOP_NEW = """#ifdef __EMSCRIPTEN__
    emscripten_set_main_loop(doom_em_step, 0, 1);
#else
    while (1)
    {
		// frame syncronous IO operations
		I_StartFrame ();

		TryRunTics (); // will run at least one tic

		S_UpdateSounds (players[consoleplayer].mo);// move positional sounds

		// Update display, next frame, with current state.
		if (screenvisible)
		{
			D_Display ();
		}
    }
#endif
"""


def strip_bad_prefix(text: str) -> str:
    if BAD_PREFIX not in text:
        return text
    start = text.index(BAD_PREFIX)
    if "#endif" not in text[start:]:
        return text
    end = text.index("#endif", start) + len("#endif\n")
    # Drop optional extra newlines after removed block
    while end < len(text) and text[end] == "\n":
        end += 1
    return text[:start] + text[end:]


def patch_i_video() -> None:
    if not IVIDEO.is_file():
        return
    t = IVIDEO.read_text(encoding="utf-8")
    old = "extern int I_InitInput(void);"
    new = "extern void I_InitInput(void);"
    if old in t and new not in t:
        IVIDEO.write_text(t.replace(old, new, 1), encoding="utf-8")
        print("Patched i_video.c I_InitInput declaration.")


def main() -> None:
    if not PATH.is_file():
        raise SystemExit(f"Missing {PATH} — run scripts/fetch-doom-source.sh first.")

    patch_i_video()

    text = PATH.read_text(encoding="utf-8")
    text = strip_bad_prefix(text)

    if "doom_em_step" in text and "emscripten_set_main_loop" in text:
        print("d_main.c already patched.")
        return

    if EM_INSERT_ANCHOR not in text:
        raise SystemExit("d_main.c: insert anchor not found (upstream changed?).")

    text = text.replace(EM_INSERT_ANCHOR, EM_BLOCK, 1)

    if LOOP_OLD not in text:
        raise SystemExit("d_main.c: while-loop block not found (upstream changed?).")

    text = text.replace(LOOP_OLD, LOOP_NEW, 1)
    PATH.write_text(text, encoding="utf-8")
    print("Patched d_main.c for Emscripten.")


if __name__ == "__main__":
    main()
