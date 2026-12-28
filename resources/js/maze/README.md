# The Nurse in the Maze

The horror game behind the front door of the school. People get there from the login page: look inside the clinic, walk around, cross the lawn and press the door (`enterSchool` in `public/js/pov.js`). The address is `/maze`.

Nobody plays without an account. Guests only get the login, and these scripts are not in `public/`: `MazeController` sends them, all in one answer, to people who are logged in.

| File | What it does |
|---|---|
| `main.js` | Starts everything, one run of the game, saving, winning and losing |
| `maze.js` | Makes a new maze for every run: corridors, rooms, lamps, lockers, and where the things lie |
| `doors.js` | The doors: which are open, shut or locked, where the keys may lie, and how a door swings |
| `models.js` | The shapes of the walls, the furniture and the things you can take |
| `engine.js` | Draws it all with WebGL 2, without a library |
| `real.js` | Real materials and real light: photos of surfaces, the tiles for walls, floors and ceilings (`BAKE`), and the shadows of the flashlight, a bulb and the moon |
| `house.js` | The old house that the whole maze is in: walls, floors, windows, doors and beams, and what every piece of furniture becomes |
| `flesh.js` | How the nurse looks: her skin, eyes, teeth, uniform and hair |
| `child.js` | How the three children look: skin, porcelain, eyes, clothes and hair, and the inside of their faces |
| `nurse.js` | How she crawls, and how her hair moves. Also her old body, for when the pack cannot be loaded |
| `ghost.js` | What she wants. **The difficulties are the table `MODES` here** |
| `scare.js` | The moments when somebody is right in your face |
| `kids.js` | The three children: how they move and twitch, and their second face. Also their old bodies, for when the pack cannot be loaded |
| `visit.js` | What the children want from you |
| `petals.js` | How the face of a child opens: the plates, their arms, the teeth, and the second ring |
| `voice.js` | Makes their words, without recordings |
| `gun.js` | The tranq gun: where it lies, loading, shooting, how you hold it, and the fire of a shot |
| `hands.js` | Your left hand with the flashlight, and the light that comes back to your hands from the walls |
| `sanity.js` | What you see and hear when you lose your mind |
| `player.js` | Keys, mouse, touch, walking and the flashlight |
| `audio.js` | All sounds and the music. There are no recordings |
| `ui.js` | The card with your account, menus, bars and the map |

The number of books of a difficulty stands in `MODES` and in the menu in `resources/views/maze.blade.php`. Change both.

The map lies in the maze like the books do, once in every run, between a fifth and half of the way to the exit. Without it, M shows nothing.

E opens and closes a door. A shut one stops you and her, and nobody sees through it. She opens it, but that takes her a moment. Some rooms are locked (`locks` in `MODES` says how many). A key opens one room, whichever you like, and is then used up. There are as many keys as locked rooms, no key lies behind a lock, and the exit, the map and the start never do either. The map shows the locks in red.

She crawls on the floor, the walls and the ceiling (`cling` in `ghost.js` chooses, `surface` in `nurse.js` turns her body). She has to come down for doorways and to catch you.

Every maze has one hole in the ceiling (`trap` in `maze.js`), on the way to the exit, with blood around it. She falls out of it once in every run. It costs sanity, not health. In No Ghost nothing happens there.

When she catches you (`hit` in `main.js`, played by `scare.js`): she screams, stabs you twice, bites your neck, and then flees at once (`flee` in `ghost.js`) until she is out of sight. You cannot lose more health while she holds you. If it kills you, you fall and see her go. The times of the blows are `STABS` and `BITE`.

After the last book a tranq gun lies on a cabinet or a stool about six cells away, and the map marks it. Who has no map yet gets one with that book. It has two darts (`DARTS` in `gun.js`). R loads them, and only then can you shoot, with a click or with Space. The bar shows what is loaded and what is not: `2 / 0`. A dart puts her down for three seconds (`STUN`), also in the air.

In that last hunt she can also leap at you (`LEAP` in `ghost.js`). She crouches and screams for 0.6 seconds, flies up to 11 metres at 10.5 metres a second, and then needs 5 seconds before the next one. She only leaps when she sees you and nothing is in between, so a corner, a locker or a shut door helps. On Easy she lands behind somebody who runs away, on Nightmare she does not.

When less than 45 sanity is left, your head sometimes turns to the left by itself, and her face is right there (`LEFT` in `scare.js`). It is a hallucination, so it takes no health. The first one comes after 3 to 9 seconds, the next ones after about 20 to 60. It never comes while she hunts you or is near, in a locker, or where a wall is too close.

The flashlight runs on batteries, for about four and a half minutes, and does not charge itself. New ones lie in the maze (`spares` in `MODES`), and 3 puts them in. Who has the map also sees a small round one at the top right (`drawNear` in `ui.js`). It only shows what is near. The exit and the tranq gun are dots at its edge while they are far away.

Three children come too, one at a time (`visit.js`). Seconds between two visits: `visits` in `MODES`. What they want gets worse with the difficulty: `kids` in `MODES`. The numbers here are those of Easy and Nightmare. The nurse goes away before one comes (`makeRoom` in `ghost.js`) and stays away until it is gone. In No Ghost there are none.
- **The lost girl** says "Please find me". You have 10 (8) seconds to find her, and must then hold your flashlight on her face for 3 (5) seconds, from at most 2.4 metres. In the hard modes she is also farther away. While the light is on her, the time stands still. She only comes when you have power or batteries.
- **The smiling boy** says "Don't move". He stands in front of you, behind you, or to your left or right, by chance (`beside`), and you hear where. When he has said it, do not take a step for 3 (6) seconds. You may look around. Then his balloon bursts, and he is gone.
- **The broken doll** shouts "LET'S PLAY!!", laughs and runs after you with a knife for 5 (8) seconds. She is a little faster than the nurse (`hunt`), up to 3.97 metres a second, and you run 4.1: who runs at once gets away. She cannot open doors.

Who fails sees one of them very close, like on an old video tape (`tape` and `snow` in `engine.js`, `tape` in `ui.js` and `audio.js`). It twitches (`twitches` in `kids.js`), its face cracks into eight plates, and they fly open like a flower (`petals.js`). In the middle is a worse face (`INSIDE` in `kids.js`). You only see that when they get you. The timing is in `shifts` in `scare.js`. While the tape runs, the picture has only 500 lines: that is how a video looks, and it leaves the time to draw a face this close. It costs 60% of what the nurse takes. In the last chase all three come together, again and again, and only run after you. Then they also break through shut doors. There is no "don't move" there: nobody could stand still then, because the nurse is there too. A dart puts a child down for three seconds, and then it is gone.

An inhaler (`inhalers` in `MODES`) gives back 35 of 100 stamina at once. The key is 4.

The whole maze is an old house. The walls, doors and furniture stand where `maze.js` put them, so nothing about the game is different: a locker is a wardrobe of the same size, and you can still hide in it. `makeHouse` in `house.js` cuts the maze into blocks (every room is one, corridors go by three by three cells), and `sight` leaves out the blocks that no straight line reaches from where you stand. Every bulb lights the walls around it, but only the nearest one throws shadows, and only the nearest window has the moon in it (`lightHouse`). The windows are where nothing is written on the wall, so `buildMaze` in `models.js` has to run before `makeHouse`.

The pictures and the shapes of the nurse and the children come from `resources/maze/house.pack` (22.6 MB, read `resources/maze/README.md`), and so do the things you can take, your hands and the gun. Without that file the maze is the old hospital, and everything looks as it did before (`ITEMS` in `models.js`). In the house the picture is also that of a film: out of focus close by, dark corners, and light in the dust (`AIR` and `film` in `engine.js`).

A run is kept in the browser until its tab closes, so **Continue** works after a reload. Nothing about the game is saved in the database.

Texture reads in the shaders of `engine.js` say their level themselves (`textureLod`). Without that, Direct3D works out every material for every pixel, and the game gets four times slower. Do not read the shadow in a vertex shader: that crashes the graphics on Windows.
