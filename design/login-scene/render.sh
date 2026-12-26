#!/bin/bash
# Renders the pictures of the login page and puts them into public/images/clinic. In Git Bash:
#   ./render.sh night          the picture behind the login text. One sky takes about 15 minutes.
#   ./render.sh inside night   the 360° pictures that open when somebody presses the nurse. One sky takes about 30 minutes.
#   ./render.sh walk           the clinic that you can walk through, always with all three skies. It takes about 30 minutes.
# night can also be day or dusk. Without it, all three are made.
cd "$(dirname "$0")"
BLENDER=${BLENDER:-$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe} # Blender from the Microsoft Store
run() { "$BLENDER" -b --factory-startup -P "$(cygpath -w "$1")" -- "${@:2}"; }

page() {
    rm -f out/frames/{head,wave,doctor}_$1_*.png

    # Two renders at the same time, with four threads each
    (
        run pictures.py clinic $1 1.6 80
        [ $1 = day ] || run sprites.py moon $1 256 48
        run sprites.py boat $1 160 48
        run sprites.py plane $1 256 48
        run sprites.py cloud1 $1 560 48
        run sprites.py cloud2 $1 480 48
    ) &
    (
        run pictures.py far $1 1.6 48
        run pictures.py banner $1 2 64
        run frames.py head $1 1.6 64
        run frames.py wave $1 1.6 64
        run frames.py doctor $1 1.3 32
    ) &
    wait
    finish finish $1
}

inside() {
    rm -f out/pov_*_$1*.{png,exr} out/frames/pov_*_$1_*.png

    # One after the other, with all threads
    run pov.py far $1 5120 16
    for place in desk chair nurse; do
        run pov.py $place $1 5120 12
        run pov.py $place $1 5120 20 life
    done
    finish pov_finish $1
}

walk() {
    rm -f out/walk_*
    rm -f out/store_*
    for sky in day dusk night; do
        run walk.py $sky 32
        run walk.py $sky 48 store
    done
    run walk_finish.py day dusk night
    grep "KB" out/walk_finish_day_dusk_night.log
    if ! grep -q "done" out/walk_finish_day_dusk_night.log; then
        echo "The files for walking are not complete. The reason is in out/walk_*.log"
        exit 1
    fi
}

finish() { # script sky
    rm -f out/$1_$2.log
    run $1.py $2
    grep "KB" out/$1_$2.log
    if ! grep -q "done" out/$1_$2.log; then
        echo "The $2 pictures are not complete. The reason is in out/*.log"
        exit 1
    fi
}

what=page
if [ "$1" = inside ]; then
    what=inside
    shift
fi

for person in nurse student waiting doctor; do
    [ -f out/cast_$person.blend ] || run sculpt.py $person
done
if [ "$1" = walk ]; then
    walk
    exit
fi
for sky in ${@:-day dusk night}; do
    $what $sky
done
