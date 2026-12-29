"""Download pinned, attributed non-audio assets for the GoGo Taiwan post."""
from pathlib import Path
import argparse
import hashlib
import json
import requests

ROOT = Path(__file__).resolve().parents[1] / 'static' / 'gogo-taiwan'


def fetch(url, target):
    url = url.replace('https://thumb.wikimedia.org/', 'https://upload.wikimedia.org/')
    response = requests.get(url, timeout=30, headers={
        'User-Agent': 'GoGoTaiwanMapNotebook/1.0 (https://mdm508.github.io; educational travel map)',
    })
    response.raise_for_status()
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(response.content)
    return response.content


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--research-dir', type=Path)
    parser.add_argument('--photos-only', action='store_true')
    args = parser.parse_args()
    if args.photos_only:
        if not args.research_dir:
            parser.error('--photos-only requires --research-dir')
        for source in sorted(args.research_dir.glob('commons-photos*.json')):
            for photo in json.loads(source.read_text()):
                target = ROOT / 'images' / (photo['placeId'] + '.jpg')
                if target.exists():
                    continue
                try:
                    payload = fetch(photo['downloadURL'], target)
                    if not payload.startswith(b'\xff\xd8'):
                        raise ValueError('Expected a JPEG photograph')
                    print('LOCATION PHOTO', photo['placeId'], len(payload), flush=True)
                except (requests.RequestException, ValueError) as error:
                    if target.exists():
                        target.unlink()  # Only the invalid new artifact owned by this script.
                    print('PHOTO UNAVAILABLE; keep labelled episode preview', photo['placeId'], type(error).__name__, flush=True)
        return
    manifest_url = 'https://raw.githubusercontent.com/plotdb/pdmaptw/master/manifest.json'
    manifest = requests.get(manifest_url, timeout=30).json()
    # The manifest's release asset is not available on GitHub. Its checked-in
    # county topology is the same attributed government release; decode the
    # two JSON literals without evaluating the JavaScript wrapper.
    source_url = 'https://raw.githubusercontent.com/plotdb/pdmaptw/master/dist/county.map.js'
    source = requests.get(source_url, timeout=30)
    source.raise_for_status()
    decoder = json.JSONDecoder()
    topo, _ = decoder.raw_decode(source.text.split('topo:', 1)[1].lstrip())
    meta, _ = decoder.raw_decode(source.text.split('meta:', 1)[1].lstrip())
    transform = topo.get('transform')
    arcs = []
    for encoded in topo['arcs']:
        x = y = 0
        decoded = []
        for a, b in encoded:
            if transform:
                x += a
                y += b
                decoded.append([round(x * transform['scale'][0] + transform['translate'][0], 6),
                                round(y * transform['scale'][1] + transform['translate'][1], 6)])
            else:
                decoded.append([a, b])
        arcs.append(decoded)

    def ring(indices):
        points = []
        for index in indices:
            arc = arcs[index] if index >= 0 else list(reversed(arcs[~index]))
            points.extend(arc if not points else arc[1:])
        return points

    features = []
    for g in topo['objects']['pdmaptw']['geometries']:
        assert g['type'] in ('Polygon', 'MultiPolygon')
        coordinates = ([ring(r) for r in g['arcs']] if g['type'] == 'Polygon'
                       else [[ring(r) for r in p] for p in g['arcs']])
        features.append({'type': 'Feature', 'properties': {
            'code': g['properties']['code'], 'name': meta['name'][g['properties']['c']]},
            'geometry': {'type': g['type'], 'coordinates': coordinates}})
    geo = {'type': 'FeatureCollection', 'features': features}
    assert len(geo['features']) == 22
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT / 'taiwan-counties.geojson').write_text(json.dumps(geo, ensure_ascii=False, separators=(',', ':')) + '\n')
    leaflet = 'https://unpkg.com/leaflet@1.9.4/dist/'
    for name in ['leaflet.js', 'leaflet.css', 'images/layers.png', 'images/layers-2x.png',
                 'images/marker-icon.png', 'images/marker-icon-2x.png', 'images/marker-shadow.png']:
        fetch(leaflet + name, ROOT / 'vendor' / 'leaflet' / name)
    fetch('https://raw.githubusercontent.com/Leaflet/Leaflet/v1.9.4/LICENSE',
          ROOT / 'vendor' / 'leaflet' / 'LICENSE')
    cluster = 'https://unpkg.com/leaflet.markercluster@1.5.3/dist/'
    for name in ['leaflet.markercluster.js', 'MarkerCluster.css', 'MarkerCluster.Default.css']:
        fetch(cluster + name, ROOT / 'vendor' / 'markercluster' / name)
    fetch('https://raw.githubusercontent.com/Leaflet/Leaflet.markercluster/v1.5.3/MIT-LICENCE.txt',
          ROOT / 'vendor' / 'markercluster' / 'LICENSE')
    pictures = []
    for lesson, vid in enumerate(['LpWhxGrLl3M', 'nGnxhJ6O1PY', 'navs9cMzb3w'], 1):
        image_url = f'https://i.ytimg.com/vi/{vid}/hqdefault.jpg'
        fetch(image_url, ROOT / 'images' / f'lesson-{lesson}.jpg')
        pictures.append({'lesson': lesson, 'file': f'images/lesson-{lesson}.jpg',
                         'source': f'https://www.youtube.com/watch?v={vid}',
                         'original': image_url, 'credit': '民視綜藝娛樂 Formosa TV Entertainments',
                         'usage': 'Source episode preview thumbnail; not a photograph of every waypoint'})
    (ROOT / 'asset-sources.json').write_text(json.dumps({
        'boundaries': {'source': source_url, 'source_sha256': hashlib.sha256(source.content).hexdigest(),
                       'government_release': meta['source'], 'manifest': manifest_url, 'license': manifest['license']},
        'leaflet': {'version': '1.9.4', 'license': 'BSD-2-Clause', 'source': 'https://leafletjs.com/'},
        'markercluster': {'version': '1.5.3', 'license': 'MIT', 'source': 'https://github.com/Leaflet/Leaflet.markercluster'},
        'episode_thumbnails': pictures,
    }, ensure_ascii=False, indent=2) + '\n')
    print('Prepared 22 county boundaries, Leaflet 1.9.4 and three credited episode thumbnails.')


if __name__ == '__main__':
    main()
