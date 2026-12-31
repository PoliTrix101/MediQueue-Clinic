# The 3D clinic on the login page

The pictures in `public/images/clinic` are rendered from the scripts in this folder with [Blender](https://www.blender.org): the picture behind the login text, the 360° pictures that open when somebody presses the nurse, and the clinic that you can walk through. MediQueue itself does not need this folder. You only need it to change the pictures.

## Change something and render it again

1. Install Blender from the Microsoft Store. These scripts were made with version 5.3 on Windows. Windows (Smart App Control) can block the zip file from blender.org.
2. Change a script. For example, the colours of the people are in `people.py`. The colours of the school uniform are `CREAM` and `BROWN` at the top of that file, and its lace and card are made in `lanyard`.
3. If you changed a person, delete `out/cast_nurse.blend` (or `student`, `waiting`, `doctor`), so that they are sculpted again.
4. In Git Bash, in this folder, run `./render.sh night` for the login page, and `./render.sh inside night` for the inside. Use `day`, `dusk` or `night`, or none of them for all three.
5. Run `./render.sh walk` for the clinic that you can walk through. It always makes all three skies, because they share their shapes.

One sky takes about 15 minutes for the login page, about 30 minutes for the inside, and about 15 minutes for walking. Make the login page first and the inside second: each uses pictures of the one before. The new pictures replace the old ones in `public/images/clinic`. If something goes wrong, the reason is in `out/*.log`. If a picture is grainy, the computer had too little free memory to smooth it. Close other programs and render it again.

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
| `inside.py` | What you only see from inside: the back of the desk, the queue on the screens, the school with the horror game, the beach, the storage room |
| `campus.py` | Lapu-Lapu City College across the path: the gate, the fence, Admin, EDUC, Hospitality Management, the oval, the gym, the roads and the cars |
| `street.py` | What makes the college look lived in: sidewalks, traffic lights, power lines, stalls, bikes, plants, air conditioners, water tanks and pipes. It also grows the trees and finds places for them |
| `crest.py` | Cuts the crest for the gate out of the round logo, `public/images/llcc.webp` |
| `pov.py` | Renders the 360° pictures, and the people in them who wave and blink |
| `pov_finish.py`, `dome.py` | Join the 360° pictures with the sky, and save them with `pov.json` |
| `simple.py`, `walk_scene.py`, `folk.py` | The same clinic with fewer and simpler shapes, for walking |
| `walk.py` | Exports these shapes, and calculates the light on all of them. With `store` it does this for the storage room and its door |
| `walk_finish.py` | Packs shapes and light into `walk*.bin` and `walk-*.webp`, and finds out where the walls are |
| `grab.mjs` | Cuts the arm, the head and the open mouth of the nurse out of the horror game and packs them into `grab.bin`, for what grabs you at the door of the school (`public/js/grab.js`). It needs no Blender: run `node grab.mjs` again when she changes in the game |
| `lib.py`, `paint.py`, `start.py` | Building blocks for all of them |

## How bright it is

The ceiling lamps ("Spot" in `ceiling_lamps` in `clinic.py`) should be the strongest light in the clinic, because they make the shadows. "Room", "Porch" and the `fill` of each sky in `stage.py` come from everywhere, so they only keep the dark places readable. If they get too strong, the floor, the desk and the walls turn white and flat.

## Places on the page

The camera sees a stage that is 640 wide and 500 high, and more at both sides. `AREAS` in `pictures.py` and `frames.py` says which part of the stage a picture shows. The page puts the pictures back in the same places with `--x`, `--y` and `--w` in `public/css/mediqueue.css`. If you change one, change the other too.

## Inside the clinic

There are three places to look from: at the desk, on the chair, and through the eyes of the nurse. `EYES` in `pov.py` says where they are, in metres. `public/js/pov.js` shows the pictures. Its `PLACES` has the same places, where the people stand for each of them, and what they say. If you move somebody in `pov.py`, move them there too.

The monitor at the desk shows the real login page, so it never gets old. `pov.js` leaves an opening in the clinic where the screen is, and puts the page behind it, as small and as slanted as the screen. A press on it flies you there until the page fills the window. The queue that `inside.py` puts on this screen is hidden behind it. `MONITOR` and `LID` in `pov.js` say where the screen is, and the lid of the laptop that covers a corner of it. If you move one of them in `clinic.py` or `inside.py`, move it there too.

The hands of the clock are not in the pictures. `pov.js` draws them, so that they show the real time.

The photo of the team behind the nurse and the round sign with the college logo outside are not in the pictures either, so you can change them without Blender. The photo is `public/images/clinic/photo.webp` (three wide and four high, 960 × 1280 pixels), and the logo is `public/images/llcc.webp`. `WALL` in `pov.js` says where they hang. The name tags over the heads are not in the photo file: `pov.js` draws them, with letters like those in Minecraft. `names` in `WALL` says who is where, so if you change the photo, change the names too. From the desk the nurse stands before the photo, so there it is only drawn where the wall is blue. If you change the colour of that wall, change `isWall` in `pov.js` too. The picture on the login page itself does not have the photo.

## Walking

`public/js/walk.js` draws the clinic live in the browser, without a library. Nothing is lit there: the light in `walk-<sky>.bin` and `walk-<sky>-map.webp` comes from Blender, so it looks almost like the pictures, and works on a weak computer too. Only the doctor moves around, so he gets the light of the place where he is.

You cannot walk through anything that is between 16 cm and 1.55 m high. `walk_finish.py` makes that map from the shapes, so new furniture gets its walls by itself. Between the desk and the nurse's chair it is so narrow that `body` in `walk.js` makes you thinner there. If you move one of them, look at that line too. Where the doctor walks is `ROUND` in `walk.js`. What people say while you walk is `PLACES.walk` in `pov.js`.

The trees, palms and hedges move in the wind, and you hear the same wind. `WIND` in `pov.js` says where it blows and how the gusts come and go. They cross the garden from the sea, so every tree gets them at another moment. `bend` in `walk.js` swings the trunks, and `blow` in its shader the branches and the leaves. In the 360° pictures the trees stand still.

The leaves and the grass are made in the browser. Blender only says where a leaf is: `cards` in `walk.js` puts a whole twig there, and `drawTwigs` draws the picture of that twig. `MANY` says how many twigs a plant shows. The grass is real blades around you, on every lawn that nothing stands on, so a new path or bench keeps itself free. `LAWN` says how dense it is and how far it goes. More of either makes walking slower.

The bark is made in the browser too. The `bark` shader in `walk.js` paints it once when the clinic loads, one picture for the trees and one with rings for the palms, and `wood` puts it on the trunks.

The clouds and the plane move while you walk. Blender puts them into the picture of the sky (`walk-<sky>-far.webp`), so `clean` in `walk.js` takes them out again, and `puffs` draws them where they are now. `SKIES` and `CLOUDS` in `walk.js` have the same numbers as `dome.py`, so change both together. In the 360° pictures the clouds stand still.

You jump with the space bar and crouch with C. `LEAP` and `DUCK` in `pov.js` say how high and how low. The map only knows where the walls are, and not how high they are, so you cannot jump onto furniture or crawl under it.

## The college

`campus.py` builds the college like the photo from the air. The clinic is at the bottom of that photo, so on the map x gets smaller to the right and y gets smaller to the top:

- **The gate** is opposite the clinic. Its words are in `gate`, and the page hangs the crest on it (`crest.webp`). Run `crest.py` in Blender again when the logo changes.
- **Admin** is to the left behind the gate, then comes a long white building, and at the end of the main road the school with the horror game (`school` in `inside.py`).
- **EDUC** is behind the field with the cars, and the **oval** is behind EDUC. **Hospitality Management** is on the right, and the gym next to the school.

`GATE`, `TOP`, `OVAL`, `ROADS`, `PAVED`, `FIELD` and `LAMPS` at the top of the file are the map. The browser gets the same numbers in `walk.bin`, and `campusGround` in `walk.js` draws the roads, the field and the lanes of the track from them. Grass grows only where none of these are. If you move the school, move `GATE` in `pov.js` and `FACE` and `BOARD` in `sign.js` too. If the college gets larger, three more places need its new size: the lawn in `walk.py` (`flat("Lawn"...)`), the part where you can walk in `walk_finish.py` (`X0`, `Y0`, `NX` and `NY`), and `LAWN` in `walk.js`. `SPRINT` in `pov.js` is how fast you run outside.

Every building counts from its own front: a goes to the right of whoever stands before it, out comes to them, and z goes up.

## Life at the college

Blender only makes what stands still. Everything that moves, and how things look close up, is made in the browser. No picture, model or sound comes from outside.

- **`public/js/town.js`** has the cars, the people, the birds, the flags, smoke and falling leaves, fireflies, wild flowers and rocks. The cars drive on `ROADS`, stop at the traffic lights and wait for you. `SUNS` at the top says for every sky how strong the sun is, how much haze there is, and which lamps are on.
- **`public/js/shine.js`** has the materials (concrete, plaster, brick, metal, wood, asphalt), the rooms behind the windows, live shadows, reflections, puddles and the glow. `LEVELS` at the top says how much of it Low, Medium and High show.
- **`SURFACE` in `walk.py`** says what every colour of Blender is made of. A new material needs a line there, or it stays plain.
- `CROSSING`, `MANHOLES`, `PUDDLES` and `BEDS` in `street.py` are the map of the street. `branching` grows a tree, and `poisson` finds places that are never too close to each other.

The time goes on by itself while you walk. `HOURS` in `pov.js` says how long day, dusk and night are.

## The sign for the horror game

Who is already logged in does not see this page, so the student dashboard has its own card for the game (`game-card` in `resources/views/student/dashboard.blade.php`).

The carnival sign at the end of the main road, before the school, the arrow and the yellow board with the warning do not come from Blender. `public/js/sign.js` makes them, so you can change them without rendering. `WORDS` at the top of that file has all the words. If you change the warning, change it for screen readers too: it is on the button of the school door in `clinic-inside.blade.php`. A press on the sign takes you to the door of the school and into the game. The 360° pictures do not show the sign.

## Things that you can use

This works only while you walk. You press a thing, or its round button when you are near.

- **The paper on the desk:** `public/js/pad.js` lets you write and draw on it. The drawing also shows on the desk. Nothing is saved or sent, so it is gone when you leave the page. This one also works from the 360° pictures.
- **The chair of the nurse:** it rolls when you walk against it, and you can hold it and take it with you.
- **The drawers** in the desk and in the storage room slide out. `store.js` puts a few medicines into them, another choice every time, each kind in its own row. The top drawer of the desk has bandages and the like (`SUPPLIES`).
- **The notebooks** on the shelf of the desk: their pages are `$books` in `clinic-inside.blade.php`, and `BOOKS` in `things.js` says which one stands where. You can write on every page.

`public/js/things.js` makes the chair, the drawers and the notebooks loose. In `walk.bin` all furniture is one shape, so `cut` takes them out by the place where they stand. If you move one of them in `inside.py`, move it in `CHAIR`, `DESK`, `CUPBOARD` or `BOOKS` too. The plant in the pot is made in the same file (`plantShapes`), and replaces the simple one from Blender.

## The storage room

Only the clinic that you can walk through has this room, because in the pictures its door is shut. `storage` in `inside.py` builds it with empty shelves. The browser puts the medicines on them: `public/js/store.js` makes a box with its label for every medicine that the nurse has in Storage, so new medicines show up by themselves. There are 27 places. When there are more medicines, some share a place.

The login page is open to everybody, so `MedicineRoomController` only sends what a medicine is and whether the clinic has it. It never sends how many there are, where they are, when they expire, or the notes of the nurse.

## Sounds

There are no recordings. `public/js/sound.js` makes the sea, the wind, the air conditioner, the plane, the steps, the door, the drawers, the wheels of the chair, the pen and the singing robot voices in the browser. `VOICES` says how high and how fast each person sings, `TUNE` which notes, and `PLACES` how loud the sea and the wind are outside, in the clinic and in the storage room.
