# The 3D clinic on the login page

The pictures in `public/images/clinic` are rendered from the scripts in this folder with [Blender](https://www.blender.org). MediQueue itself does not need this folder. You only need it to change the picture.

## Change something and render it again

1. Install Blender from the Microsoft Store. These scripts were made with version 5.3 on Windows. Windows (Smart App Control) can block the zip file from blender.org.
2. Change a script. For example, the colours of the people are in `people.py`. The colours of the school uniform are `CREAM` and `BROWN` at the top of that file, and its lace and card are made in `lanyard`.
3. If you changed a person, delete `out/cast_nurse.blend` (or `student`, `waiting`, `doctor`), so that they are sculpted again.
4. In Git Bash, in this folder, run `./render.sh night`. Use `day`, `dusk` or `night`, or no word for all three.

One sky takes about 15 minutes. The new pictures replace the old ones in `public/images/clinic`. If something goes wrong, the reason is in `out/*.log`.

## Files

| File | What it does |
| --- | --- |
| `stage.py` | The camera, and the light for each sky |
| `clinic.py` | The building, the furniture and the garden |
| `people.py` | The nurse, the two students in the school uniform, and the doctor |
| `cast.py`, `sculpt.py` | Keep the finished people, move them, and put them in their places |
| `far.py` | The sea, the bridge, the city, the boat, the plane, the moon and the clouds |
| `pictures.py` | Renders the big pictures: `clinic`, `far`, and `banner` for phones |
| `frames.py` | Renders the moving people: the head and hand of the nurse, and the doctor's walk |
| `sprites.py` | Renders the small things: moon, boat, plane and clouds |
| `finish.py` | Adds the glow around lamps and saves the WebP files |
| `lib.py`, `start.py` | Building blocks for all of them |

## Places on the page

The camera sees a stage that is 640 wide and 500 high, and more at both sides. `AREAS` in `pictures.py` and `frames.py` says which part of the stage a picture shows. The page puts the pictures back in the same places with `--x`, `--y` and `--w` in `public/css/mediqueue.css`. If you change one, change the other too.
