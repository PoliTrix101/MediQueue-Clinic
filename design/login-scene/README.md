# The 3D clinic on the login page

The pictures in `public/images/clinic` are rendered from the scripts in this folder with [Blender](https://www.blender.org): the picture behind the login text, the 360° pictures that open when somebody presses the nurse, and the clinic that you can walk through. MediQueue itself does not need this folder. You only need it to change the pictures.

## Change something and render it again

1. Install Blender from the Microsoft Store. These scripts were made with version 5.3 on Windows. Windows (Smart App Control) can block the zip file from blender.org.
2. Change a script. For example, the colours of the people are in `people.py`. The colours of the school uniform are `CREAM` and `BROWN` at the top of that file, and its lace and card are made in `lanyard`.
3. If you changed a person, delete `out/cast_nurse.blend` (or `student`, `waiting`, `doctor`), so that they are sculpted again.
4. In Git Bash, in this folder, run `./render.sh night` for the login page, and `./render.sh inside night` for the inside. Use `day`, `dusk` or `night`, or none of them for all three.
5. Run `./render.sh walk` for the clinic that you can walk through. It always makes all three skies, because they share their shapes.

One sky takes about 15 minutes for the login page, about 30 minutes for the inside, and about 10 minutes for walking. Make the login page first and the inside second: each uses pictures of the one before. The new pictures replace the old ones in `public/images/clinic`. If something goes wrong, the reason is in `out/*.log`. If a picture is grainy, the computer had too little free memory to smooth it. Close other programs and render it again.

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
| `inside.py` | What you only see from inside: the back of the desk, the queue on the screens, the school, the beach, the storage room |
| `pov.py` | Renders the 360° pictures, and the people in them who wave and blink |
| `pov_finish.py`, `dome.py` | Join the 360° pictures with the sky, and save them with `pov.json` |
| `simple.py`, `walk_scene.py`, `folk.py` | The same clinic with fewer and simpler shapes, for walking |
| `walk.py` | Exports these shapes, and calculates the light on all of them. With `store` it does this for the storage room and its door |
| `walk_finish.py` | Packs shapes and light into `walk*.bin` and `walk-*.webp`, and finds out where the walls are |
| `lib.py`, `paint.py`, `start.py` | Building blocks for all of them |

## Places on the page

The camera sees a stage that is 640 wide and 500 high, and more at both sides. `AREAS` in `pictures.py` and `frames.py` says which part of the stage a picture shows. The page puts the pictures back in the same places with `--x`, `--y` and `--w` in `public/css/mediqueue.css`. If you change one, change the other too.

## Inside the clinic

There are three places to look from: at the desk, on the chair, and through the eyes of the nurse. `EYES` in `pov.py` says where they are, in metres. `public/js/pov.js` shows the pictures. Its `PLACES` has the same places, where the people stand for each of them, and what they say. If you move somebody in `pov.py`, move them there too.

The monitor at the desk shows the real login page, so it never gets old. `pov.js` leaves an opening in the clinic where the screen is, and puts the page behind it, as small and as slanted as the screen. A press on it flies you there until the page fills the window. The queue that `inside.py` puts on this screen is hidden behind it. `MONITOR` and `LID` in `pov.js` say where the screen is, and the lid of the laptop that covers a corner of it. If you move one of them in `clinic.py` or `inside.py`, move it there too.

The hands of the clock are not in the pictures. `pov.js` draws them, so that they show the real time.

The photo of the team behind the nurse and the round sign with the college logo outside are not in the pictures either, so you can change them without Blender. The photo is `public/images/clinic/photo.webp` (three wide and four high, 960 × 1280 pixels), and the logo is `public/images/llcc.webp`. `WALL` in `pov.js` says where they hang. From the desk the nurse stands before the photo, so there it is only drawn where the wall is blue. If you change the colour of that wall, change `isWall` in `pov.js` too. The picture on the login page itself does not have the photo.

## Walking

`public/js/walk.js` draws the clinic live in the browser, without a library. Nothing is lit there: the light in `walk-<sky>.bin` and `walk-<sky>-map.webp` comes from Blender, so it looks almost like the pictures, and works on a weak computer too. Only the doctor moves around, so he gets the light of the place where he is.

You cannot walk through anything that is between 16 cm and 1.55 m high. `walk_finish.py` makes that map from the shapes, so new furniture gets its walls by itself. Between the desk and the nurse's chair it is so narrow that `body` in `walk.js` makes you thinner there. If you move one of them, look at that line too. Where the doctor walks is `ROUND` in `walk.js`. What people say while you walk is `PLACES.walk` in `pov.js`.

## The storage room

Only the clinic that you can walk through has this room, because in the pictures its door is shut. `storage` in `inside.py` builds it with empty shelves. The browser puts the medicines on them: `public/js/store.js` makes a box with its label for every medicine that the nurse has in Storage, so new medicines show up by themselves. There are 27 places. When there are more medicines, some share a place.

The login page is open to everybody, so `MedicineRoomController` only sends what a medicine is and whether the clinic has it. It never sends how many there are, where they are, when they expire, or the notes of the nurse.

## Sounds

There are no recordings. `public/js/sound.js` makes the sea, the wind, the air conditioner, the plane, the steps, the door and the singing robot voices in the browser. `VOICES` says how high and how fast each person sings, `TUNE` which notes, and `PLACES` how loud the sea and the wind are outside, in the clinic and in the storage room.
