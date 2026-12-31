# The Nurse in the Maze

The horror game behind the front door of the school. People get there from the login page: look inside the clinic, walk around, cross the lawn and press the door (`enterSchool` in `public/js/pov.js`). The address is `/maze`.

The menu also links to a second game in the same house, Educational Horror Mode (`resources/js/library`). It uses these files too, so look there as well when you change them.

Nobody plays without an account. Guests only get the login, and these scripts are not in `public/`: `MazeController` sends them, all in one answer, to people who are logged in.

| File | What it does |
|---|---|
| `main.js` | Starts everything, one run of the game, saving, winning and losing |
| `maze.js` | Makes a new maze for every run: corridors, rooms, lamps, lockers, and where the things lie |
| `chest.js` | The locked chest and the toy blocks with its code: where they lie, what is said about them, and how they are built. The library uses it too |
| `doors.js` | The doors: which are open, shut or locked, where the keys may lie, and how a door swings |
| `models.js` | The shapes of the walls, the furniture and the things you can take |
| `engine.js` | Draws it all with WebGL 2, without a library |
| `real.js` | Real materials and real light: photos of surfaces, the tiles for walls, floors and ceilings (`BAKE`), and the shadows of the flashlight, a bulb and the moon |
| `house.js` | The old house that the whole maze is in: walls, floors, windows, doors and beams, and what every piece of furniture becomes |
| `flesh.js` | How the nurse looks: her skin, eyes, teeth, uniform and hair, and the cut through her face |
| `maw.js` | What is behind her face when it splits from her hair to her chin: the throat and the teeth on both halves |
| `fall.js` | Your death. There are four, and they take turns: your head is bitten off, or eaten, you are stabbed, or your ribs are opened. The doll always uses her knife |
| `corpse.js` | The shapes for it: your body on its face and on its back, the mouth around you, and the arms of the nurse and of the doll |
| `back.js` | How you get back to the start when you were caught twice. Everybody has their own way to bring you there (`PLAYS`). The library uses it too, after every mistake |
| `throws.js` | What somebody throws at you while you look for the books |
| `child.js` | How the three children look: skin, porcelain, eyes, clothes and hair, and the inside of their faces |
| `nurse.js` | How she crawls, and how her hair moves. Also her old body, for when the pack cannot be loaded |
| `ghost.js` | What she wants. **The difficulties are the table `MODES` here** |
| `scare.js` | The moments when somebody is right in your face |
| `kids.js` | The three children: how they move and twitch, and their second face. Also their old bodies, for when the pack cannot be loaded |
| `visit.js` | What the children want from you |
| `petals.js` | How the face of a child opens: the plates, their arms, the teeth, and the second ring |
| `voice.js` | Makes their words, without recordings |
| `gun.js` | The tranq gun: loading, shooting, how you hold it, and the fire of a shot |
| `hands.js` | Your left hand with the flashlight, and the light that comes back to your hands from the walls |
| `sanity.js` | What you see and hear when you lose your mind |
| `player.js` | Keys, mouse, touch, walking and the flashlight |
| `audio.js` | All sounds and the music. There are no recordings |
| `ui.js` | The card with your account, menus, bars and the map |
| `turn.js` | The message of the real clinic: it is your turn, or it is time to go. The library uses it too |

## Before the menu

The corridor behind the login and behind the admission card is not part of the game: it is `public/js/hall.js`, because guests see it too. It looks like an old video tape. The lamps go out, and each time they come back she stands nearer (`WALK` and `ACT` at the top say how near and how often). The card is on the same tape: it goes dark with the lamps, it tears, and for a moment it says something else (`WRONG`). The photo on it is the profile picture from MediQueue, or somebody without a face when there is none. The rule about scares below is also for these words.

A worker draws the corridor, because the page stands still for up to a second and a half while the game gets ready. The first visit takes about two seconds to prepare it, and until then there is only snow on the tape. It stops when the menu is there, so the game has the graphics chip for itself. Without WebGL 2 or workers people see the plain corridor from `maze.css`. With "less flashing" nothing tears and there is no snow, and the lamps get dark slowly.

The number of books of a difficulty stands in `MODES` and in the menu in `resources/views/maze.blade.php`. Change both.

## The message of the clinic

Many people play while they wait for the nurse. Both games ask the server every 20 seconds (`turn.js`, `/clinic/turn`), and it answers with one of two messages, or with none. `ClinicTurnController` decides, with the same rules as the dashboard:

- **It is your turn**: the nurse has opened the visit.
- **Time to go to the clinic**: 30 minutes before the booked time for who is next, and 10 minutes before it for the others (`NEXT` and `SOON`). Not when the visit was missed, and not when every nurse of the day is out.

The game pauses under it. While something runs that cannot be paused (a jumpscare, a question of a ghost, or loading) the message waits until that is over. Its buttons do nothing in the first second, because who plays presses keys all the time. A message that you closed does not come back in the same tab. After an hour without a key or a touch nobody asks any more, so that a shared computer still logs out by itself.

It looks like MediQueue and not like the game (`resources/views/partials/clinic-turn.blade.php`, `public/css/turn.css`). **No scare may say that it is somebody's turn**: a student who really waits would believe it, and after that nobody would believe the real message. The Android app has no account, so it does not have this.

The map lies in the maze like the books do, once in every run, between a fifth and half of the way to the exit. Without it, M shows nothing.

The tranq gun is in a locked chest (`chest.js`), and all the books lie in the maze. Its code is `CODE`: BIT3B. Five toy blocks with these signs lie on the floor all over the maze, and each one goes to its own place in the code by itself, at the top left of the screen and on the lock. With all five the chest opens. In No Ghost, where there are no books, it holds one of the keys. The chest and the blocks never lie behind a locked door. The map marks the chest as soon as you have seen it, have the whole code, or have all the books. In the last chase it also marks the missing blocks, until you have the gun. The blocks are near the end of `maze.loot`, and after them come the gun and the bullets: a run that was kept before there was a chest goes on with an open one (`before` in `build`). `maze.lies()` is everything that you can still take, without what is in the shut chest. `node --test tests/js/chest.test.mjs` checks many mazes.

E opens and closes a door. A shut one stops you and her, and nobody sees through it. She opens it, but that takes her a moment. Some rooms are locked (`locks` in `MODES` says how many). A key opens one room, whichever you like, and is then used up. There are as many keys as locked rooms, no key lies behind a lock, and the exit, the map and the start never do either. The map shows the locks in red.

She crawls on the floor, the walls and the ceiling (`cling` in `ghost.js` chooses, `surface` in `nurse.js` turns her body). She has to come down for doorways and to catch you.

Every maze has one hole in the ceiling (`trap` in `maze.js`), on the way to the exit, with blood around it. She falls out of it once in every run. It costs sanity, not health, and you stay where you are. In No Ghost nothing happens there.

**She only sees you when you shine your flashlight on her** (`shines` in `ghost.js`: within 24 degrees of the middle of the light, and not farther than `see` in `MODES`). With the light off you are not there for her, also when she is right next to you: she does not see you, does not hear your steps, cannot catch you, and goes past you (`passes`). Once she hunts you she follows your light, wherever it points. Turn it off, and she loses you after 0.6 seconds (`BLIND`) and looks for you for a moment. This is so in the last chase too. She still feels it when you take a book. Your eyes get used to the dark, so that you see a little without light (`game.night` in `main.js`). The children see you with and without it.

When she catches you (`hit` in `main.js`, played by `scare.js`): she screams, stabs you twice, bites your neck, and lets go of you. After that she is away for at least 8 seconds (`off` in `ghost.js`, it goes faster the more books you have). In the last chase she hunts you again as soon as she is back. You cannot lose more health while she holds you. Her face splits lengthwise while she screams (`splitAt` in `maw.js`, `split` in `nurse.js`: 0 is shut, 1 is open). The times of the blows are `STABS` and `BITE`.

When she or a child catches you, you stay where you are. **Every second time you are taken back to the start** (`letGo` and `takesBack` in `main.js`, `back.js`). `game.caught` counts, and both count together. Your books, your things, your map and the open doors stay as they are: only your place changes. Who closes the page in the middle of a second time is at the start too (`keep`). The hole in the ceiling and the face on your left never take you anywhere. In the library every mistake takes you back, so `back.js` still has a way for each of them:
- **The nurse** drags you over the floor, with her face to you, in the direction with the most room.
- **The hole in the ceiling:** she pulls you up into it, and you fall out of the ceiling at the start.
- **The face on your left:** everything turns around you, faster and faster.
- **The lost girl** winds the tape back. You fly backwards along the way that you really came (`back.walked` keeps it, without the circles), or along the shortest one after a reload.
- **The smiling boy:** you blink, and are nearer to the start every time. He stands there and comes closer (`STANDS`).
- **The broken doll** throws you away, head over heels.

With "less flashing" nothing turns and there is no snow. `node --test tests/js/back.test.mjs` plays all of them in many mazes.

Without health you die (`fall.js`), whoever got you. Every death is a list of scenes in `PLAYS`, with how long each one takes. Her arms end 1.2 metres behind her hands, so let them come from a side where that end is out of the picture. It looks for a direction with enough room on the floor. Without `house.pack` there is no body and no pool, and the game is over right after you hit the floor.

The tranq gun in the chest has three bullets (`DARTS` in `gun.js`: in the code a bullet is a dart). Ten more lie in the maze (`bullets` in `MODES`), each of them once, and you can take them before you have the gun. After the last book the map marks the chest, and who has no map yet gets one with that book. R loads up to three, and only then can you shoot, with a click or with Space. The bar shows what is loaded and what is not: `3 / 2`. A bullet puts her down for three seconds (`STUN`), also in the air. **In her head it is ten seconds** (`HEAD`). Then she gets up with a scream, and for nine seconds (`SHOCK` in `main.js`) everything you see smears (`haze` in `engine.js`, it keeps the picture before) and you hear your heart. With "less flashing" it smears less.

While you look for the books, somebody throws things (`throws.js`): a chair, a television, a picture, a candlestick, a bag or a knife. The first one comes after 20 to 36 seconds, the next ones after 26 to 58. They always miss and take no health, only a little sanity. Nothing flies while she hunts you, while a child is there, in a locker, or in the last chase. In No Ghost nothing is thrown.

In that last hunt she can also leap at you (`LEAP` in `ghost.js`). She crouches and screams for 0.6 seconds, flies up to 11 metres at 10.5 metres a second, and then needs 5 seconds before the next one. She only leaps when she sees you and nothing is in between, so a corner, a locker or a shut door helps. On Easy she lands behind somebody who runs away, on Nightmare she does not.

When less than 45 sanity is left, your head sometimes turns to the left by itself, and her face is right there (`LEFT` in `scare.js`). It is a hallucination, so it takes no health. The first one comes after 3 to 9 seconds, the next ones after 75 to 130 (`again`). It never comes while she hunts you or is near, in a locker, or where a wall is too close.

The flashlight runs on batteries, for about four and a half minutes, and does not charge itself. New ones lie in the maze (`spares` in `MODES`), and 3 puts them in. F switches it, and on a touch screen the button **Light off** / **Light on** does (`.touch-light`). Who has the map also sees a small round one at the top right (`drawNear` in `ui.js`). It only shows what is near. The exit and the tranq gun are dots at its edge while they are far away.

Three children come too, one at a time (`visit.js`). Seconds between two visits: `visits` in `MODES`. What they want gets worse with the difficulty: `kids` in `MODES`. The numbers here are those of Easy and Nightmare. The nurse goes away before one comes (`makeRoom` in `ghost.js`) and stays away until it is gone. In No Ghost there are none.
- **The lost girl** says "Please find me". You have 10 (8) seconds to find her, and must then hold your flashlight on her face for 3 (5) seconds, from at most 2.4 metres. In the hard modes she is also farther away. While the light is on her, the time stands still. She only comes when you have power or batteries.
- **The smiling boy** says "Don't move". He stands in front of you, behind you, or to your left or right, by chance (`beside`), and you hear where. When he has said it, do not take a step for 3 (6) seconds. You may look around. Then his balloon bursts, and he is gone.
- **The broken doll** shouts "LET'S PLAY!!", laughs and runs after you with a knife for 5 (8) seconds. She is a little faster than the nurse (`hunt`), up to 3.97 metres a second, and you run 4.1: who runs at once gets away. She cannot open doors.

Who fails sees one of them very close, like on an old video tape (`tape` and `snow` in `engine.js`, `tape` in `ui.js` and `audio.js`). It twitches (`twitches` in `kids.js`), its face cracks into eight plates, and they fly open like a flower (`petals.js`). In the middle is a worse face (`INSIDE` in `kids.js`). You only see that when they get you. The timing is in `shifts` in `scare.js`, and `COMES` there gives each of them its own way to your face: the girl climbs up on you, the boy pulls you down to where he is, and the doll jumps from one side to the other and stabs three times. While the tape runs, the picture has only 500 lines: that is how a video looks, and it leaves the time to draw a face this close. It costs 60% of what the nurse takes. In the last chase all three come together, again and again, and only run after you. Then they also break through shut doors. There is no "don't move" there: nobody could stand still then, because the nurse is there too. A bullet puts a child down for three seconds, and then it is gone.

An inhaler (`inhalers` in `MODES`) gives back 35 of 100 stamina at once. The key is 4. Stamina comes back 35% faster than in the library (`RESTS` in `main.js`).

The whole maze is an old house. The walls, doors and furniture stand where `maze.js` put them, so nothing about the game is different: a locker is a wardrobe of the same size, and you can still hide in it. `makeHouse` in `house.js` cuts the maze into blocks (every room is one, corridors go by three by three cells), and `sight` leaves out the blocks that no straight line reaches from where you stand. Every bulb lights the walls around it, but only the nearest one throws shadows, and only the nearest window has the moon in it (`lightHouse`). The windows are where nothing is written on the wall, so `buildMaze` in `models.js` has to run before `makeHouse`.

The pictures and the shapes of the nurse and the children come from `resources/maze/house.pack` (22.6 MB, read `resources/maze/README.md`), and so do the things you can take, your hands and the gun. Without that file the maze is the old hospital, and everything looks as it did before (`ITEMS` in `models.js`). In the house the picture is also that of a film: out of focus close by, dark corners, and light in the dust (`AIR` and `film` in `engine.js`).

A run is kept in the browser until its tab closes, so **Continue** works after a reload. Nothing about the game is saved in the database.

Texture reads in the shaders of `engine.js` say their level themselves (`textureLod`). Without that, Direct3D works out every material for every pixel, and the game gets four times slower. Do not read the shadow in a vertex shader: that crashes the graphics on Windows.
