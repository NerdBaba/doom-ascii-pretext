/*
 * Browser / Emscripten backend for doom-ascii (replaces doomgeneric_ascii.c).
 * Exposes framebuffer for JS; input via doom_wasm_key().
 */

#include "doomgeneric.h"
#include "doomkeys.h"
#include "m_argv.h"

#include <emscripten.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define EVENT_BUFFER_LEN 257U

struct event_buffer_t {
	bool pressed;
	unsigned char key;
};

static struct timespec ts_init;
static struct timespec input_buffer[256];
static struct event_buffer_t event_buffer[EVENT_BUFFER_LEN];
static struct event_buffer_t *event_buf_loc;

static unsigned keypress_smoothing_ms = 42;

static int64_t sub_timespec_ms(const struct timespec *t1, const struct timespec *t0)
{
	return (t1->tv_sec - t0->tv_sec) * 1000L + (t1->tv_nsec - t0->tv_nsec) / 1000000L;
}

static void timespec_from_emscripten_now(struct timespec *out)
{
	const double ms = emscripten_get_now();
	const time_t sec = (time_t)(ms / 1000.0);
	const long nsec = (long)((ms - (double)sec * 1000.0) * 1000000.0);
	out->tv_sec = sec;
	out->tv_nsec = nsec;
}

void DG_AtExit(void)
{
}

void DG_Init(void)
{
	int i = M_CheckParmWithArgs("-kpsmooth", 1);
	if (i > 0)
		keypress_smoothing_ms = (unsigned)atoi(myargv[i + 1]);

	memset(input_buffer, 0, sizeof input_buffer);
	memset(event_buffer, 0, sizeof event_buffer);
	event_buf_loc = event_buffer;
	timespec_from_emscripten_now(&ts_init);
}

void DG_DrawFrame(void)
{
	/* Terminal ANSI path skipped; JS reads DG_ScreenBuffer. */
}

void DG_SleepMs(const uint32_t ms)
{
	(void)ms;
}

uint32_t DG_GetTicksMs(void)
{
	struct timespec now;
	timespec_from_emscripten_now(&now);
	return (uint32_t)(sub_timespec_ms(&now, &ts_init));
}

EMSCRIPTEN_KEEPALIVE void doom_wasm_key(int is_keydown, int doom_key)
{
	struct timespec now;

	if (doom_key <= 0 || doom_key >= 256)
		return;

	timespec_from_emscripten_now(&now);
	if (is_keydown)
		input_buffer[doom_key] = now;
	else
		memset(&input_buffer[doom_key], 0, sizeof(struct timespec));
}

void DG_ReadInput(void)
{
	struct timespec prev_input_buffer[256];
	memcpy(prev_input_buffer, input_buffer, sizeof prev_input_buffer);

	struct timespec now;
	timespec_from_emscripten_now(&now);

	memset(event_buffer, 0, sizeof event_buffer);
	event_buf_loc = event_buffer;

	for (int i = 1; i < 256; i++) {
		if (event_buf_loc >= event_buffer + EVENT_BUFFER_LEN - 1)
			break;

		if (!memcmp(&input_buffer[i], &(struct timespec){0}, sizeof(struct timespec)))
			continue;

		if (sub_timespec_ms(&now, &input_buffer[i]) > (int64_t)keypress_smoothing_ms) {
			input_buffer[i] = (struct timespec){0};
			*event_buf_loc++ = (struct event_buffer_t){.key = (unsigned char)i};
			continue;
		}

		if (!memcmp(&prev_input_buffer[i], &(struct timespec){0}, sizeof(struct timespec)))
			*event_buf_loc++ =
				(struct event_buffer_t){.key = (unsigned char)i, .pressed = true};
	}

	event_buf_loc = event_buffer;
}

int DG_GetKey(int *const pressed, unsigned char *const doomKey)
{
	if (!event_buf_loc->key)
		return 0;

	*pressed = event_buf_loc->pressed;
	*doomKey = event_buf_loc->key;
	event_buf_loc++;
	return 1;
}

void DG_SetWindowTitle(const char *const title)
{
	EM_ASM({ document.title = UTF8ToString($0); }, title);
}

EMSCRIPTEN_KEEPALIVE uint32_t *doom_wasm_screen_ptr(void)
{
	return DG_ScreenBuffer;
}

EMSCRIPTEN_KEEPALIVE unsigned doom_wasm_res_x(void)
{
	return DOOMGENERIC_RESX;
}

EMSCRIPTEN_KEEPALIVE unsigned doom_wasm_res_y(void)
{
	return DOOMGENERIC_RESY;
}

EMSCRIPTEN_KEEPALIVE void doom_wasm_set_resolution(unsigned resx, unsigned resy)
{
	if (resx < 40 || resx > 200 || resy < 25 || resy > 150) {
		return;
	}

	DOOMGENERIC_RESX = resx;
	DOOMGENERIC_RESY = resy;

	if (DG_ScreenBuffer) {
		free(DG_ScreenBuffer);
	}
	DG_ScreenBuffer = malloc((unsigned long)DOOMGENERIC_RESX * DOOMGENERIC_RESY * 4);
}
