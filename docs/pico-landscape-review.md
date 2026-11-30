# Endless Landscape: course fit and review

Adapted 2026-11-29 from the supplied project draft. This is an optional detour
after Phase 5 (Drawing Graphics) and before Phase 6 (The SSD1306 Driver), not a
new numbered phase. No existing lesson is renumbered.

## Editorial choices

- Keep the course's quiet context aside, objectives, setup, coffee-and-cream
  colors, exercise components, closed hints/answers, and Homework hierarchy.
  Seven numbered problems have 1–3 hints and an explicit takeaway; the final
  three are substantial independent projects. Solutions use the same native
  reveal pattern as earlier lessons rather than a separate teacher-only site.
- Reuse Phase 5 drawing and draw–show timing, Phase 3 page indexing, and Phase 2
  masks. The driver stays a borrowed tool; classes, inheritance, controller
  initialization, and bus signaling remain in the later numbered phases.
- Start with a 24×16 world and 8×16 window. Let students inspect a boundary
  crossing before opening the formula. A second view uses identical pixel data
  to connect the window to two page slices, with explicit flat indices.
- Give the two pictures distinct roles and memory widths. Explain why drawing
  on world doesn't send anything, why copying dark pixels matters, and why
  each picture needs its own width in page-index arithmetic.
- Require single-frame boundary tests before a finite animation. Explain how to
  make it endless only after it works. Separate offset speed, pause duration,
  rendering, and transfer cost.
- Measure before optimizing; retain the slow implementation as a reference.
  The fast version handles two slices within each source page, normalizes
  offsets, rejects mismatched lengths, and preserves the original world.
  It doesn't promise a particular speedup or fewer I2C bytes.
- Separate desktop and Pico environments in both downloads and prose. Supply
  file/validation plumbing as commented scaffolds, leaving the mapping, copying,
  and encoding work to students. Only setup executes in fresh starter files.
- Reject grey/color/transparent image pixels explicitly. Introduce raw binary
  as headerless pixel data; validate dimensions and byte counts. A six-byte
  hand-calculated fixture provides a check independent of round-trip decoding.
- Frame the full artwork stage as a later sitting. Further parallax/procedural
  work is optional, not a second list of numbered exercises.
- Add the detour to Phase 5's forward links, Phase 6's context/back links, the
  project roadmap, and the course index. Keep the direct Phase 5→6 route.

## Validation

`python3 scripts/check_landscape_lesson.py --build-dir BUILD_DIRECTORY`
executes the actual solution functions against an independent two-dimensional
pixel model, random data, different source/destination widths, full and partial
wraps, negative/oversized offsets, and invalid dimensions/lengths. It tests PNG
conversion with Pillow, independent known bytes, random round trips, rejected
alpha/color/height inputs, and raw loading. It also checks the rendered page,
navigation, local fragments/downloads, MathML, unique IDs, and JavaScript syntax.

`node scripts/check_landscape_model.cjs` runs the real interactive script with
a minimal DOM/canvas stand-in. It checks every offset and traced column, both
pages, selected bytes, range endpoints, independent instances, formula reveal,
and reset. This is a behavior check, not a browser rendering test.

The existing Phase 6 checks should continue to pass. Build output belongs in a
temporary directory; do not stage output/. The official driver and MIT license
are unchanged. Software checks do not measure a physical OLED or bus timing.

Validated locally: Hugo produced 112 pages using a temporary static staging
directory that omits only the unrelated js-draw development source checkout.
All website assets and both new downloads are included; repository build
configuration is unchanged. Both new check scripts and the existing Phase 6
checks passed, including rendered-link checks.

Browser checks passed for the offset-22 wrap, traced screen column 7, Page 1
flat indices and two copy ranges, formula reveal, all seven answer reveals,
and all twelve glossary definitions. The course index retains six numbered
phases with the detour nested under Phase 5. Both downloads have download
attributes and match their rendered copies; the page reported no console
errors. At requested viewport widths 390 and 320 (client widths 375 and 305
after the scrollbar), the document had no horizontal overflow with all
answers/definitions open. A wide comparison table was wrapped in the shared
scroll-table component, and canvas labels now reserve equal height so both
picture tops align. The viewport override was reset after testing.
