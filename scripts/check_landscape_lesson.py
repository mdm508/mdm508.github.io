#!/usr/bin/env python3
"""Check the detour's actual solution code; no Pico or bus timing simulated.

Requires desktop Pillow. --build-dir additionally checks rendered navigation,
question/glossary structure, downloads, fragments, and inline JS syntax.
"""
import argparse
import ast
from html.parser import HTMLParser
import json
from pathlib import Path
import random
import re
import subprocess
import sys
import tempfile
import types
from urllib.parse import unquote, urlsplit

from PIL import Image

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content/post/the-endless-landscape.md"
PICO = ROOT / "static/downloads/pico/endless-landscape-lab.py"
DESKTOP = ROOT / "static/downloads/pico/landscape-image-lab.py"


class Picture:
    """Independent 2D pixel grid, deliberately not the byte renderer's layout."""
    def __init__(self, width, height, lit=0):
        self.width, self.height = width, height
        self.rows = [[lit] * width for _ in range(height)]

    def pixel(self, x, y, color=None):
        if color is None:
            return self.rows[y][x]
        self.rows[y][x] = color

    def fill(self, color):
        for row in self.rows:
            row[:] = [color] * self.width

    def hline(self, x, y, width, color):
        for dx in range(width):
            self.pixel(x + dx, y, color)

    def fill_rect(self, x, y, width, height, color):
        for dy in range(height):
            self.hline(x, y + dy, width, color)

    def packed(self):
        return bytearray(sum(self.rows[page * 8 + bit][x] * (2 ** bit)
                             for bit in range(8))
                         for page in range(self.height // 8)
                         for x in range(self.width))


def functions(text, env):
    blocks = re.findall(r"```python\n(.*?)```", text, re.S)
    for block in blocks:
        tree = ast.parse(block)
        # Later answer definitions deliberately replace earlier student stubs.
        for node in tree.body:
            if isinstance(node, ast.FunctionDef):
                exec(compile(ast.Module(body=[node], type_ignores=[]), str(SOURCE), "exec"), env)
    return blocks


def raises(error, function, *args):
    try:
        function(*args)
    except error:
        return
    raise AssertionError(f"Expected {error.__name__} from {function.__name__}")


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids, self.links = [], []
        self.feed(text)

    def handle_starttag(self, tag, pairs):
        attributes = dict(pairs)
        if "id" in attributes:
            self.ids.append(attributes["id"])
        for key in ("href", "src"):
            if key in attributes:
                self.links.append(attributes[key])


def check_build(build):
    slugs = ("post/the-endless-landscape", "post/drawing-graphics",
             "post/the-ssd1306-driver", "post/pico-oled-project", "courses/pico")
    for slug in slugs:
        location = build / slug / "index.html"
        html = location.read_text()
        page = Page(html)
        assert len(page.ids) == len(set(page.ids)), slug
        for href in page.links:
            url = urlsplit(href)
            if url.scheme or url.netloc or (url.path and not url.path.startswith("/")):
                continue
            target = build / url.path.lstrip("/") if url.path else location
            if target.is_dir():
                target /= "index.html"
            assert target.exists(), (slug, href)
            if url.fragment and target.suffix == ".html":
                assert unquote(url.fragment) in Page(target.read_text()).ids, (slug, href)
        assert "/post/the-endless-landscape/" in html, slug
        if slug == "post/the-endless-landscape":
            assert sum(value.startswith("q") and re.match(r"q\d-", value) is not None
                       for value in page.ids) == 7
            assert len([value for value in page.ids if value.startswith("term-")]) == 12
            assert html.count("data-landscape-lab") >= 2
            assert "<math" in html and "&lt;section" not in html
            for attributes, script in re.findall(r"<script([^>]*)>(.*?)</script>", html, re.S):
                if "application/ld+json" in attributes or not script.strip():
                    continue
                with tempfile.NamedTemporaryFile(mode="w", suffix=".js") as file:
                    file.write(script)
                    file.flush()
                    subprocess.run(["node", "--check", file.name], check=True, capture_output=True)
    for starter in (PICO, DESKTOP):
        assert starter.read_bytes() == (build / "downloads/pico" / starter.name).read_bytes()
    print("PASS rendered lessons, course navigation, fragments, downloads, math, and JS syntax")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--build-dir", type=Path)
    args = parser.parse_args()
    text = SOURCE.read_text()
    questions = re.findall(r'{{< lesson-exercise number="(\d+)"(.*?) >}}(.*?){{< /lesson-exercise >}}', text, re.S)
    assert [item[0] for item in questions] == list("1234567")
    for number, _, body in questions:
        hints = re.search(r"{{< hints >}}(.*?){{< /hints >}}", body, re.S)
        assert hints and 1 <= len(re.findall(r"^- ", hints[1], re.M)) <= 3, number
        assert body.count("{{< answer >}}") == body.count("{{< /answer >}}") == 1
    assert text.index("## Load the Verified Picture") < text.index("## Homework")
    assert "### Explain yourself" in text and "### Exercises" in text
    assert text.count('{{< reveal-controls scope="glossary" >}}') == 1
    glossary = json.loads((ROOT / "data/landscape_glossary.json").read_text())
    assert len(glossary) == len({term["id"] for term in glossary}) == 12
    assert not text.startswith('---\ntitle: "Phase ')

    # The only supplied implementation used by conversion is explicitly a scaffold.
    desktop = DESKTOP.read_text()
    helper = desktop.split("# def read_artwork(filename):", 1)[1].split("\n\n", 1)[0]
    helper = "def read_artwork(filename):" + "\n".join(line[2:] if line.startswith("# ") else line for line in helper.split("\n"))
    env = {"Image": Image}
    exec(helper, env)
    blocks = functions(text, env)
    for starter in (PICO, DESKTOP):
        tree = ast.parse(starter.read_text())
        assert not any(isinstance(node, (ast.FunctionDef, ast.ClassDef, ast.For, ast.While))
                       for node in tree.body), "Starter must run setup only"
        assert "https://mdm508.github.io/post/the-endless-landscape/" in starter.read_text()
        assert "ssd1306.py" in starter.read_text()
    print(f"PASS seven problems, 1–3 hints, Homework/glossary, {len(blocks)} Python fences, setup-only starters")

    rng = random.Random(563)
    slow, fast, advance = (env[name] for name in ("draw_window", "draw_window_fast", "advance_offset"))
    for width, view, height in ((9, 8, 8), (24, 8, 16), (128, 128, 64),
                                (129, 128, 64), (384, 128, 64), (385, 128, 64)):
        world = Picture(width, height)
        world.rows = [[rng.randrange(2) for _ in range(width)] for _ in range(height)]
        source = world.packed()
        original = bytes(source)
        offsets = range(-1, width + 1) if width < 30 else (0, 1, width - view, width - view + 1, width - 1, width, -1, width * 3 + 17)
        for offset in offsets:
            target = Picture(view, height, lit=1)
            slow(world, target, width, offset, view, height)
            expected_rows = [[row[(offset + x) % width] for x in range(view)] for row in world.rows]
            assert target.rows == expected_rows
            destination = bytearray([255] * (view * height // 8))
            fast(source, destination, width, offset, view, height)
            assert destination == target.packed(), (width, view, height, offset)
            assert len(destination) == view * height // 8 and bytes(source) == original
            assert world.packed() == source
    for offset, width, speed, expected in ((383,384,1,0), (382,384,5,3), (2,384,-5,381)):
        assert advance(offset, width, speed) == expected
    for offset in range(-30, 30):
        for speed in (-25, -1, 0, 1, 5, 25):
            assert 0 <= advance(offset, 24, speed) < 24
    same = bytearray(128 * 8)
    raises(ValueError, fast, same, same, 128, 0)
    for dimensions in ((127, 128, 64), (384, 128, 63), (384, 0, 64)):
        source_width, view_width, height = dimensions
        raises(ValueError, fast, bytearray(3072), bytearray(1024), source_width, 0, view_width, height)
    raises(ValueError, fast, bytearray(3071), bytearray(1024), 384, 0)
    raises(ValueError, fast, bytearray(3072), bytearray(1023), 384, 0)
    city = Picture(384, 64)
    env["build_world"](city, 384, 64)
    assert all(city.rows[60]) and not any(city.rows[61])
    for number, x in enumerate(range(0, 384, 32)):
        top = 60 - (8 + number % 4 * 8)
        assert city.pixel(x + 4, top) == 1 and city.pixel(x + 8, top + 3) == 0
    print("PASS slow/fast equivalence, zeros, wrap boundaries, different widths/pages, unchanged world, fixed lengths, and offset direction")

    with tempfile.TemporaryDirectory() as directory:
        directory = Path(directory)
        fixture = Image.new("RGBA", (3, 16), (0, 0, 0, 255))
        for point in ((0, 0), (1, 7), (2, 8), (0, 15)):
            fixture.putpixel(point, (255, 255, 255, 255))
        filename = directory / "tiny.png"
        fixture.save(filename)
        data, width, height = env["convert_image"](filename)
        assert data == bytearray([1, 128, 0, 128, 0, 1])
        assert env["preview_converted"](data, width, height).tobytes() == fixture.convert("RGB").tobytes()
        for width, height in ((3, 16), (129, 64), (384, 64)):
            original = Image.new("RGB", (width, height))
            original.putdata([(255,255,255) if rng.randrange(2) else (0,0,0)
                              for _ in range(width * height)])
            original.save(filename)
            data, w, h = env["convert_image"](filename)
            decoded = env["preview_converted"](data, w, h)
            assert decoded.tobytes() == original.tobytes()
            assert len(data) == width * height // 8
        for color in ((0,0,0,0), (255,255,255,127), (128,128,128,255), (255,0,0,255)):
            Image.new("RGBA", (3, 16), color).save(filename)
            raises(ValueError, env["convert_image"], filename)
        Image.new("RGB", (3, 15), "black").save(filename)
        raises(ValueError, env["convert_image"], filename)
        raises(ValueError, env["preview_converted"], bytes(5), 3, 16)
        raises(ValueError, env["preview_converted"], bytes(6), 3, 15)
        env["framebuf"] = types.SimpleNamespace(FrameBuffer=lambda data, w, h, fmt: (data, w, h), MONO_VLSB=0)
        raw = directory / "world.bin"
        raw.write_bytes(bytes(3072))
        pixels, image = env["load_image"](raw, 384, 64)
        assert len(pixels) == 3072 and image[0] is pixels
        raises(ValueError, env["load_image"], raw, 385, 64)
        raises(ValueError, env["load_image"], raw, 384, 32)
        raises(FileNotFoundError, env["load_image"], directory / "missing.bin", 384, 64)
    print("PASS independent six-byte fixture, PNG round trips, alpha/color/height rejection, decode validation, and raw loading")
    if args.build_dir:
        check_build(args.build_dir)


if __name__ == "__main__":
    main()
