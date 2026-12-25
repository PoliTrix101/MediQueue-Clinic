#!/bin/bash
# Renders the pictures of the login page and puts them into public/images/clinic.
# In Git Bash: ./render.sh night (or day, dusk, or nothing for all three). One sky takes about 15 minutes.
cd "$(dirname "$0")"
BLENDER=${BLENDER:-$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe} # Blender from the Microsoft Store
run() { "$BLENDER" -b --factory-startup -P "$(cygpath -w "$1")" -- "${@:2}"; }

for person in nurse student waiting doctor; do
    [ -f out/cast_$person.blend ] || run sculpt.py $person
done

for sky in ${@:-day dusk night}; do
    rm -f out/finish_$sky.log out/frames/*_${sky}_*.png

    # Two renders at the same time, with four threads each
    (
        run pictures.py clinic $sky 1.6 80
        [ $sky = day ] || run sprites.py moon $sky 256 48
        run sprites.py boat $sky 160 48
        run sprites.py plane $sky 256 48
        run sprites.py cloud1 $sky 560 48
        run sprites.py cloud2 $sky 480 48
    ) &
    (
        run pictures.py far $sky 1.6 48
        run pictures.py banner $sky 2 64
        run frames.py head $sky 1.6 64
        run frames.py wave $sky 1.6 64
        run frames.py doctor $sky 1.3 32
    ) &
    wait

    run finish.py $sky
    grep "KB" out/finish_$sky.log
    if ! grep -q "done" out/finish_$sky.log; then
        echo "The $sky pictures are not complete. The reason is in out/*.log"
        exit 1
    fi
done
