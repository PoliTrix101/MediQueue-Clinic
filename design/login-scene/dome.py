"""The sky all around, for the 360° pictures: its colours, the stars, the sun or the moon, clouds and a plane. In the colours of the login page."""
import os

import numpy as np

import start
from paint import FOLDER, blur, read, resize
from stage import PARTS

# Colours from the horizon up to the top, by height in degrees. At sunset the side of the sun has its own colours, and the rest the second ones.
SKY = {
    "day": ([(0, "#eaf8ff"), (5, "#bfe3ff"), (14, "#84c3ff"), (32, "#4a8df3"), (60, "#2261dd"), (90, "#1440b0")],) * 2,
    "dusk": ([(0, "#ffc27a"), (5, "#ff9c74"), (13, "#f0648c"), (28, "#8f459c"), (50, "#3b3196"), (90, "#171c5e")],
             [(0, "#cf7aa0"), (7, "#a3559c"), (20, "#66409a"), (42, "#3b3196"), (90, "#171c5e")]),
    "night": ([(0, "#4a70cc"), (7, "#2f53b2"), (20, "#1c3787"), (48, "#101f5c"), (90, "#060b2b")],) * 2,
}
# Direction in degrees (0 is the sea, 90 is right), height, width, picture and 1 for mirrored
CLOUDS = [(-104, 13, 30, 2, 0), (-133, 24, 38, 1, 1), (-171, 13, 30, 2, 1), (163, 27, 44, 1, 0), (127, 12, 27, 2, 0), (96, 23, 34, 1, 1), (-76, 25, 32, 1, 0),
          (-40, 11, 20, 2, 1), (-14, 13, 22, 1, 0), (14, 10, 18, 2, 0), (49, 12, 24, 1, 1), (-150, 45, 40, 2, 0), (110, 46, 44, 2, 1)]
SUN, MOON, NEW_MOON = (-145.8, 36), (-103.8, 33.3), (142, 38)  # where the light of stage.py and pov.py comes from


def colour(value):
    return np.array([int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def place(back, picture, turn, up, wide):
    """Puts a small picture on the dome. Near the top it becomes wider, as everything does in such a picture."""
    high, full = back.shape[:2]
    each = full / 360
    w, h = round(wide * each / np.cos(np.radians(up))), round(wide * each * picture.shape[0] / picture.shape[1])
    part = np.clip(resize(picture, w, h), 0, 1)
    top, columns = round((90 - up) * each - h / 2), (np.arange(w) + round((turn + 180) * each - w / 2)) % full
    for row, line in enumerate(part):
        back[top + row, columns] = line[:, :3] + back[top + row, columns] * (1 - line[:, 3:4])


def dome(sky, wide):
    high, each = wide // 2, wide / 360
    up = (90 - (np.arange(high) + .5) / each).astype(np.float32)
    turn = ((np.arange(wide) + .5) / each - 180).astype(np.float32)
    near, away = (np.stack([np.interp(np.maximum(up, 0), [s[0] for s in stops], [colour(s[1])[c] for s in stops]) for c in range(3)], 1).astype(np.float32) for stops in SKY[sky])
    side = np.exp(-(np.abs(turn + 3) / 62) ** 2)[None, :, None]
    back = near[:, None] * side + away[:, None] * (1 - side)

    def far_from(spot):
        """How far every point of the sky is from a spot, in degrees."""
        y, x = np.radians(up)[:, None], np.radians(turn)[None]
        a, b = np.radians(spot[1]), np.radians(spot[0])
        return np.degrees(np.arccos(np.clip(np.sin(y) * np.sin(a) + np.cos(y) * np.cos(a) * np.cos(x - b), -1, 1)))[..., None].astype(np.float32)

    def shine(spot, *rings):
        nonlocal back
        far = far_from(spot)
        for size, power, tint in rings:
            amount = np.exp(-(far / size) ** 2) * power
            back = back * (1 - amount) + np.array(tint, np.float32) * amount
        return far

    if sky != "day":
        pick = np.random.default_rng(2)
        count = 2600 if sky == "night" else 700
        height, way, light = np.degrees(np.arcsin(pick.uniform(.06, 1, count))), pick.uniform(0, wide, count), pick.uniform(.15, 1, count) ** 3
        stars = np.zeros((high, wide, 1), np.float32)
        for size, few in ((.045, light < .45), (.068, light >= .45)):  # size in degrees
            dots = np.zeros_like(stars)
            dots[((90 - height[few]) * each).astype(int), way[few].astype(int), 0] = .25 + light[few]
            stars += (blur(dots, size * each) * (size * each) ** 2 * 6.6).astype(np.float32)
        fade = np.clip((up - (4 if sky == "night" else 16)) / 22, 0, 1)[:, None, None] * (1 if sky == "night" else .8)
        back += np.clip(stars, 0, 1) * fade * (1 - back)
    if sky == "day":
        far = shine(SUN, (26, .40, (1, .97, .86)), (9, .55, (1, .97, .84)), (4.2, .8, (1, .98, .88)))
        disc = np.clip((2.3 - far) / .5, 0, 1)
        back = back * (1 - disc) + np.array((1, 1, .97), np.float32) * disc
    else:
        spot, power = (MOON, 1) if sky == "night" else (NEW_MOON, .5)
        shine(spot, (20, .20 * power, (.72, .82, 1)), (6.5, .34 * power, (.72, .82, 1)))
        place(back, read(os.path.join(FOLDER, f"orb-{sky}.webp")), *spot, 5.6)
    for turn_, height, size, kind, mirror in CLOUDS:
        cloud = read(os.path.join(FOLDER, f"cloud{kind}-{sky}.webp"))
        place(back, cloud[:, ::-1] if mirror else cloud, turn_, height, size)
    place(back, read(os.path.join(FOLDER, f"plane-{sky}.webp")), -62, 17, 7)
    return back


def backdrop(sky, wide=5120):
    """The sky with everything that is far away in front of it: the sea, the bridge and the land around, from the render of pov.py far."""
    back, each = dome(sky, wide), wide / 360
    low, high, _ = PARTS["far"]
    far = read(os.path.join(start.OUT, f"pov_far_{sky}.png"))
    tall = round((high - low) * each)
    if far.shape[1] != wide:
        far = np.clip(resize(far, wide, tall), 0, 1)
    first = round((90 - high) * each)
    rows = slice(first, first + len(far))
    back[rows] = far[..., :3] + back[rows] * (1 - far[..., 3:4])
    back[rows.stop:] = back[rows.stop - 1]  # nobody sees what is below
    place(back, read(os.path.join(FOLDER, f"boat-{sky}.webp")), -33, -.55, 3.4)
    return back
