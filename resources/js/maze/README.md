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
| `nurse.js` | Her body and how she crawls. There are two of it: a fine one, and a rough one for her shadow and for when she is far away |
| `ghost.js` | What she wants. **The difficulties are the table `MODES` here** |
| `scare.js` | The moments when she is right in your face |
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

A run is kept in the browser until its tab closes, so **Continue** works after a reload. Nothing about the game is saved in the database.

Texture reads in the shaders of `engine.js` say their level themselves (`textureLod`). Without that, Direct3D works out every material for every pixel, and the game gets four times slower. Do not read the shadow in a vertex shader: that crashes the graphics on Windows.
