"""First lines of every script: a log file, low priority so the computer stays usable, and an empty scene."""
import ctypes
import os
import sys
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
sys.path.insert(0, HERE)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
BEGAN = time.time()


def begin(name):
    os.makedirs(os.path.join(OUT, "frames"), exist_ok=True)
    sys.stdout = sys.stderr = open(os.path.join(OUT, name + ".log"), "w", buffering=1)
    kernel = ctypes.windll.kernel32
    kernel.SetPriorityClass(kernel.GetCurrentProcess(), 0x4000)
    sys.excepthook = lambda *error: (traceback.print_exception(*error), sys.stdout.flush(), os._exit(1))
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def say(*words):
    print(f"{time.time() - BEGAN:6.1f}s", *words)


def cycles(scene, width, height, samples, threads=0, transparent=False, bounces=6):
    render, engine = scene.render, scene.cycles
    render.engine = "CYCLES"
    render.resolution_x, render.resolution_y, render.resolution_percentage = width, height, 100
    render.film_transparent = transparent
    if threads:
        render.threads_mode, render.threads = "FIXED", threads
    engine.device, engine.samples = "CPU", samples
    engine.use_adaptive_sampling, engine.adaptive_threshold = True, .02
    engine.use_denoising, engine.denoiser = True, "OPENIMAGEDENOISE"
    engine.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    engine.max_bounces, engine.diffuse_bounces, engine.glossy_bounces = bounces, 3, 4
    engine.transmission_bounces, engine.transparent_max_bounces = 6, 16
    engine.caustics_reflective = engine.caustics_refractive = False
    engine.sample_clamp_indirect = 6
    engine.blur_glossy = .6
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGBA" if transparent else "RGB"
