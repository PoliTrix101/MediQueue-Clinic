# Educational Horror Mode

A second game in the house of the maze (`resources/js/maze`). You are locked in the library of the old hospital, collect ten books about medicines, and answer the ghosts that come for you. The address is `/maze/library`, and the menu of the maze links to it. Only people who are logged in can play.

| File | What it does |
|---|---|
| `library.js` | Starts everything, one run, reading, the bag, and every picture |
| `quiz.js` | **All rules and numbers** (`RULES`, `LONG`): lives, points, seconds, questions. It draws nothing, so `node --test tests/js/quiz.test.mjs` checks it |
| `haunt.js` | How a ghost comes at you: the dark, the run or the leap, the question, the scare |
| `children.js` | The girl, the boy and the doll: how they come, and when their faces open |
| `noise.js` | The words of the ghosts, your heart, paper |
| `panel.js` | The pages, the question, the hearts and the smoke |
| `shelves.js` | The old books on the shelves |

The page is `resources/views/library.blade.php`, and its style is `public/css/library.css`.

## A visit

After three books somebody comes every 20 to 45 seconds, but never while a page is open. It is the nurse, the girl, the boy or the doll. Everyone comes once before somebody comes again.

1. `flicker`, `silence`: the lights go, and it is quiet.
2. `chase`: she runs or leaps at you from up to 11 metres away. There is no jumpscare yet.
3. `show`, `ask`: the question. The five seconds begin when it and all four choices can be seen. She creeps closer in slow motion, and her face opens a little more with every second: `FACE` in `children.js` for the plates of a child, `JAW`, `SPLIT` and `CREEPS` in `haunt.js` for the mouth of the nurse, the cut through her face, and how near they come.
4. A right answer: `right`. "AWGH!", smoke, and you go on.
5. A wrong answer, or none: `scare`. Only now all of the face flies open and jumps at you, from wherever it had got to. A child gets to your face in its own way (`COMES` in `resources/js/maze/scare.js`). Then `wrong`: she laughs, and you lose one of three lives.
6. After a wrong answer you are taken back to the start (the state `back` in `library.js`, played by `resources/js/maze/back.js`), by each of them in another way. Your books and points stay. In the last round the next question comes there.

Without lives you fall and lie in your blood (`resources/js/maze/fall.js`, the state `fall` in `library.js`), and then the game is over. After the last book come five questions in a row. A mistake there costs a life too, but the right answers that you have still count.

In low-scare mode they walk to you, nobody screams, no face opens, after a mistake it only gets dark until you are at the start, and in the end you only sink down, without blood. Reduced flashing takes away the flicker, the shaking and the snow of the tape.

## The last book

One of the ten books is in a locked chest (`resources/js/maze/chest.js`). It opens when you have all five toy blocks with its code BIT3B **and** the nine other books, so the book in it is always the last one, and closing it begins the final round. The blocks stay yours after a mistake.

## The map

One map lies in every library, not far from the start (`scatter('map')` in `resources/js/maze/maze.js`). Who has it can open the whole map with M: every wall, where you have been, the way out, the chest, and the books and toy blocks that you still need (`chart` in `panel.js`). You can walk with it, but the ghosts still come, and then it closes. The small round map is there from the start.

## Medicines and scores

An admin changes the medicines under **Game Medicines** (`/admin/game-medicines`). They are in the table `library_medicines`, and the first ten come from `LibraryMedicineSeeder`. A run takes ten of them by chance, and needs at least four.

`LibraryController` keeps the best score of every player and which medicines were missed. The score is worked out in the browser. The server refuses one that is not possible, but it cannot see whether somebody really played, so do not use it for grades.

## The message of the clinic

When it is the turn of the player in the real clinic, a message of MediQueue comes over the game (`resources/js/maze/turn.js`, and more about it in the README there). It waits until a question is answered and you walk again, so it never costs a life.
