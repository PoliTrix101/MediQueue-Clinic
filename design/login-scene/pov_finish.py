"""Makes the 360° pictures of the login page from the renders of pov.py: pov_finish.py sky [spot...]
It puts the sky behind what is far away, and that behind the clinic, adds the soft glow around lamps, and saves WebP files in
public/images/clinic. The people who wave and blink are small pictures in one more file. pov.json says where they belong."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
sky, spots = start.ARGS[0], start.ARGS[1:] or ("desk", "chair", "nurse")
start.begin("pov_finish_" + sky)
import json
import numpy as np
from dome import backdrop
from paint import FOLDER, GLOW, blur, buffer, read, resize, save
from stage import PARTS

WIDE, SMALL = 5120, 4096  # pixels for all 360 degrees, on computers and on phones
EACH = WIDE / 360


def file(*names):
    return os.path.join(start.OUT, "_".join(("pov", *names)))


def fit(part, low, high):
    """A render in its full size, and the first of its rows in the whole picture."""
    tall = round((high - low) * EACH)
    if part.shape[1] != WIDE:
        part = np.clip(resize(part, WIDE, tall), 0, 1)
    return part, round((90 - high) * EACH)


def whole(spot):
    """The sharp middle and the simpler top and bottom, joined where they overlap."""
    full = np.zeros((WIDE // 2, WIDE, 4), np.float32)
    for ending in ("_top", "_low", ""):
        low, high, _ = PARTS[ending]
        part, first = fit(read(file(spot, sky) + ending + ".png"), low, high)
        soft = round(2 * EACH)
        weight = np.ones(len(part), np.float32)
        if ending == "":
            weight = np.clip(np.minimum(np.arange(len(part)) + .5, np.arange(len(part))[::-1] + .5) / soft, 0, 1).astype(np.float32)
        rows = slice(first, first + len(part))
        full[rows] = part * weight[:, None, None] + full[rows] * (1 - weight[:, None, None])
    return full


def glow(spot):
    """The soft light around everything that shines. It goes on over the left and right edge, where the picture meets itself."""
    lights = np.clip(read(file(spot, sky, "glow.exr"))[..., :3], 0, 9)
    each, more = lights.shape[1] / 360, 96
    lights = np.concatenate([lights[:, -more:], lights, lights[:, :more]], 1)
    soft = sum(blur(lights, size * each) * weight for size, weight in ((.12, .16), (.24, .20), (.68, .24), (1.8, .18)))[:, more:-more]
    return np.clip(resize(1 - np.exp(-soft * GLOW[sky]), WIDE, WIDE // 2), 0, 1)


def webp(name, pixels, quality):
    pick = np.random.default_rng(1)
    pixels = pixels + pick.uniform(-.7, .7, pixels.shape[:2] + (1,)).astype(np.float32) / 255  # a little noise, or the sky gets stripes
    save(name, buffer(np.clip(pixels, 0, 1)), quality)


back = backdrop(sky, WIDE)
start.say("sky")
path = os.path.join(FOLDER, "pov.json")
places = json.load(open(path)) if os.path.exists(path) else {}
for spot in spots:
    near, light = whole(spot), glow(spot)

    def join(near, area=(slice(None), slice(None))):
        picture = near[..., :3] + back[area] * (1 - near[..., 3:4])
        return picture + light[area] * (1 - picture)

    picture = join(near)
    webp(f"pov-{spot}-{sky}", picture, 80)
    webp(f"pov-{spot}-{sky}-small", np.clip(resize(picture, SMALL, SMALL // 2), 0, 1), 78)

    # The people who move: every small picture fades into the big one at its edges. All of them go next to each other in one file.
    found, strip, x = {}, [], 0
    for label, part in json.load(open(file(spot, "life.json"))).items():
        low, high, left, right = part["area"]
        area = slice(round((90 - high) * EACH), round((90 - low) * EACH)), slice(round((left + 180) * EACH), round((right + 180) * EACH))
        tall, wide = area[0].stop - area[0].start, area[1].stop - area[1].start
        down, across = (np.clip((np.minimum(np.arange(n), np.arange(n)[::-1]) + .5) / 10, 0, 1) for n in (tall, wide))
        edge = (down[:, None] * across[None])[..., None]
        found[label] = {"at": [area[1].start, area[0].start, wide, tall], "from": x, "count": part["count"]}
        for i in range(part["count"]):
            frame = read(os.path.join(start.OUT, "frames", f"pov_{spot}_{sky}_life_{label}_{i}.png"))
            strip.append(join(frame, area) * edge + picture[area] * (1 - edge))
            x += wide
    tall = max(s.shape[0] for s in strip)
    strip = [np.concatenate([s, np.repeat(s[-1:], tall - s.shape[0], 0)]) for s in strip]
    webp(f"pov-{spot}-{sky}-life", np.concatenate(strip, 1), 84)
    places[spot] = {"life": [x, tall], "parts": found}
with open(path, "w", newline="\n") as out:
    json.dump({"size": [WIDE, WIDE // 2], **{k: places[k] for k in ("desk", "chair", "nurse") if k in places}}, out, indent=1)
    out.write("\n")
start.say("done")
