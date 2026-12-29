"""Normalize reviewed waypoint research into the static map's public data.

Usage: python scripts/build_gogo_atlas.py --research-dir /path/to/reviewed-json
Raw transcripts and speculative business identities are never published.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlparse

SITE = Path(__file__).resolve().parents[1]
ENGLISH = {
    '09007': 'Matsu / Lienchiang', '09020': 'Kinmen', '10002': 'Yilan',
    '10004': 'Hsinchu County', '10005': 'Miaoli', '10007': 'Changhua',
    '10008': 'Nantou', '10009': 'Yunlin', '10010': 'Chiayi County',
    '10013': 'Pingtung', '10014': 'Taitung', '10015': 'Hualien',
    '10016': 'Penghu', '10017': 'Keelung', '10018': 'Hsinchu City',
    '10020': 'Chiayi City', '63000': 'Taipei', '64000': 'Kaohsiung',
    '65000': 'New Taipei', '66000': 'Taichung', '67000': 'Tainan', '68000': 'Taoyuan',
}
INTRO = {
    '63000': 'The old city meets the river. Start in Dadaocheng, then notice when the episode crosses into New Taipei.',
    '65000': 'New Taipei surrounds Taipei City and reaches the sea. These lessons visit both banks of the Tamsui River and Jinshan on the north coast.',
    '10017': 'Keelung is a port city northeast of Taipei. This lesson moves between eastern fishing villages, the western coast and the inner harbour.',
}


def public_source(value):
    if isinstance(value, str):
        host = urlparse(value).hostname
        return {'url': value, 'title': host.removeprefix('www.') if host else 'Location source'}
    return {'url': value['url'], 'title': value.get('title') or urlparse(value['url']).hostname}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--research-dir', type=Path, required=True)
    args = parser.parse_args()
    photos = {}
    for f in args.research_dir.glob('commons-photos*.json'):
        for photo in json.loads(f.read_text()):
            photo_path = SITE / 'static/gogo-taiwan/images' / (photo['placeId'] + '.jpg')
            if photo_path.exists():
                photos[photo['placeId']] = {
                    'path': 'images/' + photo_path.name,
                    'alt': photo.get('alt') or photo.get('title') or photo['placeId'],
                    'source': photo['descriptionURL'], 'creator': photo['creator'],
                    'license': photo['license'], 'licenseUrl': photo['licenseURL'],
                }
    boundary = json.loads((SITE / 'static/gogo-taiwan/taiwan-counties.geojson').read_text())
    regions = {f['properties']['code']: {
        'code': f['properties']['code'], 'name': f['properties']['name'],
        'nameEn': ENGLISH[f['properties']['code']],
        'intro': INTRO.get(f['properties']['code'], 'This county or city is not covered by the first three lessons yet.'),
    } for f in boundary['features']}
    lessons = []
    for number in (1, 2, 3):
        raw = json.loads((args.research_dir / f'lesson-{number}-waypoints.json').read_text())
        places = []
        for p in raw['places']:
            assert re.fullmatch(r'[a-z0-9-]+', p['id']), 'Waypoint IDs must be safe, stable slugs'
            region = {'new-taipei': '65000'}.get(p['regionCode'], p['regionCode'])
            assert region in regions
            located = isinstance(p.get('lat'), (int, float)) and isinstance(p.get('lng'), (int, float))
            if located:
                assert 21 < p['lat'] < 27 and 118 < p['lng'] < 123
            notes = list(dict.fromkeys(str(p[k]) for k in
                         ['currentStatus', 'statusWarning', 'locationStatus', 'visitNote'] if p.get(k)))
            precision = p.get('locationPrecision') or p.get('coordinateNote') or (
                'Approximate area marker, not an entrance or activity launch site.' if p.get('approximateLocation') else
                'Official attraction/map anchor, not a surveyed entrance.' if located else
                'Exact filming location not verified; intentionally no map pin.')
            sources = [public_source(x) for x in p.get('sources', [])]
            if (isinstance(p.get('coordinateSource'), str) and p['coordinateSource'].startswith('https://')
                    and p['coordinateSource'] not in [s['url'] for s in sources]):
                sources.append(public_source(p['coordinateSource']))
            places.append({
                'id': p['id'], 'order': len(places) + 1, 'name': p['name'], 'nameEn': p['nameEn'],
                'lat': p.get('lat'), 'lng': p.get('lng'), 'region': region,
                'address': p.get('address'), 'district': p.get('district', ''),
                'description': p.get('descriptionEn') or p['description'],
                'descriptionZh': p.get('descriptionZh') or (p['description'] if number == 3 else ''),
                'seconds': round(p['timestampSeconds']), 'located': located,
                'approximate': bool(p.get('approximateLocation') or re.search(r'approximate|area|anchor', precision, re.I)),
                'precision': precision, 'visitNotes': notes, 'sources': sources,
                'photo': photos.get(p['id']), 'subStops': p.get('subStops', []),
            })
        video = raw.get('videoId') or raw['youtubeId']
        lesson = {
            'id': str(number), 'title': raw['title'], 'titleEn': raw['titleEn'],
            'shortTitle': ['The river connects us', 'A slower day in Jinshan', 'Beyond the rainy-city label'][number - 1],
            'episode': str(raw['episode']).removeprefix('Ep'),
            'videoId': video, 'youtubeUrl': f'https://www.youtube.com/watch?v={video}',
            'lingqUrl': f'https://www.lingq.com/en/learn/zh-t/web/lesson/{raw["lingqId"]}',
            'published': raw.get('publishedAt') or raw.get('uploadDate'),
            'summary': raw.get('synopsisEn') or raw.get('summary') or raw['synopsis'],
            'summaryZh': raw.get('summaryZh') or (raw.get('synopsis') if number == 3 else ''),
            'geography': raw.get('geographyNote') or raw.get('geography') or raw.get('orientation'),
            'regions': list(dict.fromkeys(p['region'] for p in places)),
            'image': f'images/lesson-{number}.jpg', 'color': ['#067d82', '#bd593b', '#365da0'][number-1],
            'places': places, 'segments': raw.get('segments') or [], 'vocabulary': raw.get('vocabulary', []),
        }
        assert len({p['id'] for p in places}) == len(places)
        assert [p['seconds'] for p in places] == sorted(p['seconds'] for p in places)
        lessons.append(lesson)
    data = {'version': 1, 'checked': '2026-12-28', 'regions': regions, 'lessons': lessons,
            'method': 'Episode sequence and approximate timestamps from the saved lesson transcripts; names, addresses and location anchors checked against linked sources. Not frame-by-frame video verification.',
            'routeNote': 'Stop numbers follow the programme, not a recommended walking or driving route. Map points are orientation anchors, not surveyed entrances.',
            'imageNote': 'Location photos are credited individually. Where no licensed location photo is available, the thumbnail is explicitly labelled as the source episode preview.'}
    for path in [SITE / 'data/gogo_taiwan_atlas.json', SITE / 'static/gogo-taiwan/atlas.json']:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    count = sum(p['located'] for lesson in lessons for p in lesson['places'])
    print(f'Prepared 3 lessons / {sum(len(l["places"]) for l in lessons)} waypoint entries / {count} honest map anchors; {len(photos)} location photos.')


if __name__ == '__main__':
    main()
