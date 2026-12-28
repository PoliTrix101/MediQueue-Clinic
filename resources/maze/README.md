# house.pack

The pictures and shapes for the realistic parts of the maze: the old house, the nurse and the three children. `MazeController::pack` sends this file, only to people who are logged in. `openPack` in `resources/js/maze/real.js` reads it.

It is one file so that the browser asks once: four bytes with the length of a list, the list (JSON), and then all pictures (WebP) and shapes behind each other. A picture has two parts. `name.a` is the colour. `name.d` is four grey squares: which way the surface leans (right, up), how rough it is, and how metal it is. For skin the last one is how deep a spot lies.

## Where everything comes from

All of it is CC0: free for everybody, also in a game that costs money, and nobody has to be named.

| From | What |
|---|---|
| [Poly Haven](https://polyhaven.com/license), surfaces | `decrepit_wallpaper`, `old_wooden_floor_01`, `broken_brick_wall`, `worn_cracked_plaster`, `weathered_planks`, `wood_peeling_paint_weathered`, `rough_linen`, `dirty_carpet` |
| Poly Haven, models | `old_bed_frame`, `painted_wooden_nightstand`, `painted_wooden_cabinet`, `wooden_bookshelf_worn`, `wheelchair_01`, `painted_wooden_chair_01`, `Television_01`, `hanging_picture_frame_01`, `pull_chain_light_socket`, `lightbulb_01`, `wooden_candlestick`, `trashbag`, `service_pistol` (`pistol`: the tranq gun, with a wider barrel of our own) |
| [MakeHuman](https://static.makehumancommunity.org/about/license.html) | The bodies of the nurse and the children, their bones, how a face looks when it is old, young, thin or screams, and your two hands |
| [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) | Their skin, teeth, tongue, lashes and brows, and the skin of your hands |

Made for this game: the book, the health pack, the pills, the batteries, the inhaler, the key, the map, the darts, the knife, the padlock with its chain, your flashlight and your sleeves, with everything that is painted on them (`kit`, `paper`, `hand`), the thistles on the wallpaper, the pictures in the frames, the uniform, the cap, the clothes and the hair of the children, the pores, and everything the shaders add (dirt, damp, mould, blood, sweat, the eyes and the hair).

The shapes have fewer faces than the originals, and the pictures are 1024 pixels wide (the skin 2048). Only the skin that the clothes leave free is in the pack, and there is no body under the cloth. The clothes of the children are loose shapes of their own. Please keep it that way.
