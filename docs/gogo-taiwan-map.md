# GoGo Taiwan travel notebook

The post at `/post/gogo-taiwan-map/` embeds a progressively enhanced travel atlas for the first three episodes in the existing geographically curated GoGo Taiwan course. These are not broadcast episodes 1–3. `/gogo-taiwan/` offers the same map in a larger view.

## Files and updates

- `content/post/gogo-taiwan-map/index.md`: post introduction.
- `layouts/shortcodes/gogo-taiwan-atlas.html`: app mount and server-rendered, text-only itinerary fallback.
- `static/gogo-taiwan/atlas.js` and `atlas.css`: scoped app code and responsive/print styles.
- `static/gogo-taiwan/atlas.json`: public, reviewed lesson and waypoint data.
- `data/gogo_taiwan_atlas.json`: identical Hugo data for the fallback.
- `static/gogo-taiwan/asset-sources.json`: map/library provenance. Photo attribution and license URLs are also included in lesson data and the visible credits.
- `scripts/build_gogo_atlas.py`: converts reviewed local research into both public JSON files. Supply `--research-dir` explicitly. Do not publish raw account exports or transcripts.
- `scripts/prepare_gogo_assets.py`: pinned map libraries, county boundaries, episode covers and licensed location photographs.

Keep the two JSON files identical. Each lesson has a stable numeric ID, source video ID, chronological stop list, regional coverage, vocabulary and source citations. Only verified geographic anchors receive coordinates. General-area anchors must remain labeled approximate; unidentified or closed historical venues should remain unpinned rather than be guessed.

## Navigation

The map uses shareable URL fragments:

- `#atlas`: whole-island overview.
- `#atlas/region/63000`: Taipei; use the county code from the data for other regions.
- `#atlas/lesson/1`: lesson guide.
- `#atlas/lesson/3/buddhas-hand-cave`: selected waypoint.

All 22 counties/cities are selectable. Regions not covered by these lessons show an explicit empty state. Nearby photo pins cluster; individual lesson guides preserve episode order rather than drawing an invented travel route.

## Verification

```sh
node --check static/gogo-taiwan/atlas.js
node scripts/check_gogo_atlas.cjs
hugo --minify
```

For an in-memory integration test, install `jsdom@26.1.0` in a temporary directory and run:

```sh
GOGO_JSDOM_DIR=/absolute/path/to/tempdir node scripts/check_gogo_atlas_dom.cjs
```

This test uses real Leaflet and MarkerCluster with mocked layout metrics. It checks navigation and data behavior, not visual rendering. Separately inspect desktop and mobile layouts in a real browser when browser tools are available.

## Editorial limits

The original episodes date from 2012–2017. Sources and existing lesson transcripts were researched in December 2026; the videos were not independently reviewed frame by frame. Addresses and current visitor guidance use linked primary sources where available. Do not imply that historical shops, prices, services, access conditions or dated bridge advisories are current. Source YouTube timestamp links open externally; no video/audio is embedded or autoplayed. LingQ links require account access. Basemap tiles require internet access, while the post's text-only guides remain available without JavaScript.
