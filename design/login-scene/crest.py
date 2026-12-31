"""Cuts the crest out of the round logo of the college (public/images/llcc.webp), for the gate and for EDUC: crest.py
There it hangs without the round sign, like on the real gate. The page draws it, so only this file has to run again for another logo."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
start.begin("crest")
import numpy as np
from paint import FOLDER, buffer, read, resize, write

picture = read(os.path.join(FOLDER, "..", "llcc.webp"))[..., :3]
high, wide = picture.shape[:2]
y, x = np.mgrid[0:high, 0:wide] * (1024 / wide)
r, g, b = (picture * 255).transpose(2, 0, 1)
if "probe" in start.ARGS:
    for px, py in ((512, 230), (180, 350), (840, 350), (150, 480), (870, 480), (230, 570), (260, 300), (512, 185), (380, 220), (100, 400), (60, 600), (740, 480), (512, 400), (320, 560), (180, 540), (250, 700), (760, 700), (500, 870)):
        start.say(px, py, picture[round(py * high / 1024), round(px * wide / 1024)] * 255)
leaves = (g > r + 40) & (g > b + 30)
warm = (r > 110) & (r > b + 45)
light = (np.minimum(np.minimum(r, g), b) > 190) & (y > 190)
blue = (b > 90) & (g < b * .435) & (y > 172) & (y < 890)
mask = (leaves | warm | light | blue) & (np.hypot(x - 511, y - 512) < 462)


def spread(seed, room):
    """Everything in room that hangs together with seed."""
    now = seed & room
    while True:
        new = now.copy()
        for axis in (0, 1):
            for back in (False, True):  # whole rows at once
                a, w = (np.flip(v, axis) if back else v for v in (new, room))
                index = np.arange(a.shape[axis]).reshape((-1, 1) if axis == 0 else (1, -1))
                last = np.maximum.accumulate(np.where(a, index, -1), axis)
                wall = np.maximum.accumulate(np.where(~w, index, -1), axis)
                a = (last > wall) & w | a
                new = np.flip(a, axis) if back else a
        if (new == now).all():
            return now
        now = new


edge = np.zeros_like(mask)
edge[[0, -1]] = edge[:, [0, -1]] = True
whole = ~spread(edge, ~mask)  # with all holes filled
seeds = np.zeros_like(mask)
for px, py in ((512, 230), (512, 400), (512, 460), (180, 480), (840, 480), (250, 700), (770, 700), (510, 130), (500, 100), (560, 125), (574, 125)):  # the ribbon, the book, the shield, both ends, the leaves and the flame
    seeds[round(py * high / 1024) - 6:round(py * high / 1024) + 7, round(px * wide / 1024) - 6:round(px * wide / 1024) + 7] = True
kept = spread(seeds, whole)  # without small spots around it
start.say("kept", round(float(kept.mean()), 3))
cut = np.concatenate([picture * kept[..., None], kept[..., None]], 2).astype(np.float32)
size = round(892 * wide / 1024)
x0, y0 = round(66 * wide / 1024), round(54 * wide / 1024)
cut = resize(cut[y0:y0 + size, x0:x0 + size], 512, 512)
write("crest", cut, 90)
if "probe" in start.ARGS:
    cut = np.clip(cut, 0, 1)
    buffer(cut[..., :3] + (1 - cut[..., 3:]) * .75).write(start.ARGS[-1])
start.say("done")
