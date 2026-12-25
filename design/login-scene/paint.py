"""Reads, blurs and saves pictures. finish.py and pov_finish.py use it."""
import os

import numpy as np
import OpenImageIO as oiio

import start

FOLDER = os.path.join(start.HERE, "..", "..", "public", "images", "clinic")
GLOW = {"day": .10, "dusk": .55, "night": .8}


def read(path):
    """Colours are multiplied by alpha, as OpenImageIO likes them."""
    picture = oiio.ImageBuf(path)
    assert not picture.has_error, picture.geterror()
    pixels = picture.get_pixels(oiio.FLOAT)
    return pixels if pixels.shape[2] == 4 else np.concatenate([pixels, np.ones_like(pixels[..., :1])], 2)


def buffer(pixels):
    high, wide, channels = pixels.shape
    picture = oiio.ImageBuf(oiio.ImageSpec(wide, high, channels, oiio.FLOAT))
    picture.set_pixels(oiio.ROI(0, wide, 0, high, 0, 1, 0, channels), np.ascontiguousarray(pixels.astype(np.float32)))
    return picture


def resize(pixels, wide, high):
    area = oiio.ROI(0, wide, 0, high, 0, 1, 0, pixels.shape[2])
    return oiio.ImageBufAlgo.resize(buffer(pixels), filtername="lanczos3", roi=area).get_pixels(oiio.FLOAT)


def write(name, pixels, quality=82, width=None):
    pixels = np.clip(pixels, 0, 1)
    if width:
        pixels = np.clip(resize(pixels, width, round(pixels.shape[0] * width / pixels.shape[1])), 0, 1)
    # A WebP file holds plain colours, so they are divided by alpha here. OpenImageIO would make see-through edges too dark.
    alpha = pixels.max(2, keepdims=True)
    near = blur(pixels, 4)  # invisible pixels get the colour next to them, or else dark rims appear when the file is made small
    pixels = np.where(alpha > .004, pixels[..., :3] / np.maximum(alpha, .004), near[..., :3] / np.maximum(near.max(2, keepdims=True), 1e-4))
    picture = buffer(np.concatenate([np.clip(pixels, 0, 1), alpha], 2))
    spec = picture.specmod()
    spec.channelnames = ("R", "G", "B", "A")
    spec.alpha_channel = 3
    spec.attribute("oiio:UnassociatedAlpha", 1)
    save(name, picture, quality)


def save(name, picture, quality):
    spec = picture.specmod()
    spec.attribute("Compression", f"webp:{quality}")
    spec.attribute("webp:method", 6)
    path = os.path.join(FOLDER, f"{name}.webp")
    assert picture.write(path, oiio.UINT8), picture.geterror()
    start.say(name, f"{picture.spec().width}x{picture.spec().height}", os.path.getsize(path) // 1024, "KB")


def blur(pixels, size):
    """A soft Gaussian blur. The edges are treated as dark."""
    high, wide = pixels.shape[:2]
    full = [-(-(n + int(size * 3)) // 64) * 64 for n in (high, wide)]  # multiples of 64 are fast
    y, x = np.fft.fftfreq(full[0])[:, None], np.fft.rfftfreq(full[1])[None]
    kernel = np.exp(-2 * (np.pi * size) ** 2 * (x * x + y * y))
    out = [np.fft.irfft2(np.fft.rfft2(pixels[..., c], s=full) * kernel, s=full)[:high, :wide] for c in range(pixels.shape[2])]
    return np.stack(out, 2)


def brighter(pixels, power):
    """The plain colours, not multiplied by alpha, and closer to white when power is more than 1."""
    plain = np.clip(pixels[..., :3] / np.maximum(pixels[..., 3:4], .004), 0, 1)
    return 1 - (1 - plain) ** np.array(power)
