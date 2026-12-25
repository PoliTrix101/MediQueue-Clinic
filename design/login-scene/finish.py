"""Makes the pictures of the login page from the renders: finish.py sky [name...]
It adds the soft glow around lamps, puts the frames of a person next to each other, and saves WebP files in public/images/clinic."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
sky, names = start.ARGS[0], start.ARGS[1:]
start.begin("finish_" + sky)
import glob
import numpy as np
from paint import FOLDER, GLOW, blur, brighter, read, resize, write

LIFT = {"day": (1, 1, 1), "dusk": (1.55, 1.46, 1.10), "night": (1.75, 1.55, 1.28)}  # the doctor walks outside the light of the clinic: red, green and blue brighter


def big(what):
    pixels = read(os.path.join(start.OUT, f"{what}_{sky}.png"))
    lights = np.clip(read(os.path.join(start.OUT, f"{what}_{sky}_glow.exr"))[..., :3], 0, 9)
    unit = pixels.shape[1] / {"clinic": 1560, "banner": 880, "far": 960}[what]  # pixels for each unit of the stage
    soft = sum(blur(lights, size * unit) * weight for size, weight in ((1.6, .16), (5, .20), (16, .24), (42, .18)))
    glow = 1 - np.exp(-soft * GLOW[sky])
    pixels[..., :3] += glow * (1 - pixels[..., :3])
    pixels[..., 3] += glow.max(2) * (1 - pixels[..., 3])
    if what == "banner":
        write(f"banner-{sky}", under(pixels, unit), 80)
    else:
        write(f"{what}-{sky}", pixels, 80)
        write(f"{what}-{sky}-small", pixels, 80, round(pixels.shape[1] / 1.6))


def under(pixels, unit):
    """Puts the sea behind the low picture for phones. It is half as large there, so that the bridge stays below the name of the page."""
    sea = resize(read(os.path.join(start.OUT, f"far_{sky}.png")), round(480 * unit), round(190 * unit))
    sea = np.concatenate([sea[:, ::-1], sea, sea[:, ::-1]], 1)  # mirrored on both sides, for the widest screens
    back = np.zeros_like(pixels)
    left, top = round((320 - (214 + 500) * .5 - 480 + 240) * unit), round((247 - (247 - 40) * .5 - 92) * unit)
    part = sea[:, max(0, -left):]
    left = max(0, left)
    part = part[:back.shape[0] - top, :back.shape[1] - left]
    back[top:top + part.shape[0], left:left + part.shape[1]] = part
    back[top + part.shape[0]:] = back[top + part.shape[0] - 1]  # the water goes on to the lower edge
    return pixels + back * (1 - pixels[..., 3:4])


def strip(what):
    """All frames from left to right in one picture. The edges fade out, so that a frame never shows as a box on the big picture."""
    frames = [read(f) for f in sorted(glob.glob(os.path.join(start.OUT, "frames", f"{what}_{sky}_??.png")))]
    high, wide = frames[0].shape[:2]
    if what == "doctor":  # only he himself, and his soft shadow on the path, which begins below the step of the clinic
        y, x = np.mgrid[0:high, 0:wide]
        ground = np.clip((1 - np.hypot(x / wide * 2 - 1, (y - 386) / 40)) * 2.5, 0, 1)[..., None]  # fades out in a circle around his feet
        near = [np.clip(blur((f[..., 3:4] > .95) * 1.0, 1.5) * 4, 0, 1) for f in frames]
        frames = [f * n + blur(f, 3) * ground * (1 - n) for f, n in zip(frames, near)]
        for f in frames:
            colours = brighter(f, LIFT[sky])
            seen = np.clip(f[..., 3:4] * 1.05 - .05, 0, 1)  # the faintest shadow goes, so that it has no border
            f[..., 3:4] = np.round(seen * 48) / 48  # fewer steps make the file smaller
            f[..., :3] = colours * f[..., 3:4]
    else:
        down, across = (np.clip((np.minimum(np.arange(n), np.arange(n)[::-1]) + .5) / 7, 0, 1) for n in (high, wide))
        frames = [f * down[:, None, None] * across[None, :, None] for f in frames]
    write(f"{what}-{sky}", np.concatenate(frames, 1), 76)


def sprite(what):
    pixels = read(os.path.join(start.OUT, f"{what}_{sky}.png"))
    if what == "moon":  # its dark side is as dark as the sky, so that is see-through
        pixels[..., 3] = np.minimum(pixels[..., 3], np.clip(pixels[..., :3].max(2) * 2.2, 0, 1))
        pixels[..., :3] = np.minimum(pixels[..., :3], pixels[..., 3:4])
        what = "orb"
    if what.startswith("cloud") and sky == "day":  # white in the sun
        pixels[..., :3] = brighter(pixels, 1.6) * pixels[..., 3:4]
    if what == "boat":  # it lies in the water: below the waterline is only its reflection, broken by small waves
        line, deep = round(pixels.shape[0] * .82), round(pixels.shape[0] * .34)
        mirror = blur(pixels[line - deep:line][::-1], .7)
        mirror = np.stack([np.roll(row, round(1.5 * np.sin(i * .9) + .9 * np.sin(i * 2.3)), 0) for i, row in enumerate(mirror)])
        pixels = np.concatenate([pixels[:line], mirror * np.linspace(.55, 0, deep)[:, None, None]])
    write(f"{what}-{sky}", pixels, 82)


def sun():
    """The sun by day: a disc that is too bright to look at, with a soft edge."""
    size = 256
    y, x = np.mgrid[0:size, 0:size] / (size - 1) * 2.1 - 1.05
    far = np.sqrt(x * x + y * y)
    light = np.clip((1.02 - far) / .10, 0, 1)[..., None]
    middle = np.clip(1 - far / .98, 0, 1)[..., None] ** .55
    colour = np.array([1, .93, .66]) * (1 - middle) + np.array([1, 1, .98]) * middle
    write("orb-day", np.concatenate([colour * light, light], 2), 85)


os.makedirs(FOLDER, exist_ok=True)
for name in names or ("clinic", "far", "banner", "head", "wave", "doctor", "moon", "boat", "plane", "cloud1", "cloud2"):
    if name in ("clinic", "far", "banner"):
        big(name)
    elif name in ("head", "wave", "doctor"):
        strip(name)
    elif name == "moon" and sky == "day":
        sun()
    else:
        sprite(name)
start.say("done")
