#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/third_party/doom-ascii/src"
OUT="$ROOT/public/wasm"

if ! command -v emcc >/dev/null 2>&1; then
  echo "emcc not found. Install Emscripten (https://emscripten.org/docs/getting_started/downloads.html)"
  echo "  e.g.  brew install emscripten"
  echo "  or    git clone https://github.com/emscripten-core/emsdk && ./emsdk install latest && ./emsdk activate latest"
  exit 1
fi

"$ROOT/scripts/fetch-doom-source.sh"
python3 "$ROOT/scripts/patch-doom-for-emscripten.py"

mkdir -p "$OUT"

# Same translation units as upstream Makefile, minus terminal backend + plus wasm backend.
OBJS=(
  i_main.c dummy.c am_map.c doomdef.c doomstat.c dstrings.c d_event.c d_items.c d_iwad.c
  d_loop.c d_main.c d_mode.c d_net.c f_finale.c f_wipe.c g_game.c hu_lib.c hu_stuff.c info.c
  i_cdmus.c i_endoom.c i_joystick.c i_scale.c i_sound.c i_system.c i_timer.c memio.c m_argv.c
  m_bbox.c m_cheat.c m_config.c m_controls.c m_fixed.c m_menu.c m_misc.c m_random.c
  p_ceilng.c p_doors.c p_enemy.c p_floor.c p_inter.c p_lights.c p_map.c p_maputl.c p_mobj.c
  p_plats.c p_pspr.c p_saveg.c p_setup.c p_sight.c p_spec.c p_switch.c p_telept.c p_tick.c
  p_user.c r_bsp.c r_data.c r_draw.c r_main.c r_plane.c r_segs.c r_sky.c r_things.c sha1.c
  sounds.c statdump.c st_lib.c st_stuff.c s_sound.c tables.c v_video.c wi_stuff.c
  w_checksum.c w_file.c w_main.c w_wad.c z_zone.c w_file_stdc.c i_input.c i_video.c
  doomgeneric.c
)

ARGS=(
  -O3 -std=gnu99
  -D_DEFAULT_SOURCE -DNORMALUNIX -DLINUX
  -DVERSION=0.3.1
  -I"$SRC"
)

for f in "${OBJS[@]}"; do
  ARGS+=("$SRC/$f")
done
ARGS+=("$ROOT/wasm/doomgeneric_wasm.c")

emcc "${ARGS[@]}" \
  -o "$OUT/doomAscii.js" \
  -lm \
  -s WASM=1 \
  -s MODULARIZE=1 \
  -s EXPORT_NAME=createDoomAsciiModule \
  -s ALLOW_MEMORY_GROWTH=1 \
  -s ENVIRONMENT=web \
  -s INVOKE_RUN=0 \
  -s EXPORTED_RUNTIME_METHODS=FS,callMain,HEAPU8,HEAPU32,cwrap \
  -s EXPORTED_FUNCTIONS=_main,_free,_malloc,_doom_wasm_key,_doom_wasm_screen_ptr,_doom_wasm_res_x,_doom_wasm_res_y,_doom_wasm_set_resolution

echo "Built $OUT/doomAscii.js and doomAscii.wasm"
