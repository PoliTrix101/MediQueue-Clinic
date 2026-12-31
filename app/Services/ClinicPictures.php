<?php

namespace App\Services;

/** Which pictures of the clinic a page shows (public/images/clinic): the login page and the walk to the horror game use the same ones. */
class ClinicPictures
{
    /** The sky around the clinic follows the time in Lapu-Lapu City, like the clock on the wall. */
    public static function sky(): string
    {
        $time = now()->format('H:i');

        return match (true) {
            $time >= '07:00' && $time < '16:30' => 'day',
            $time >= '05:00' && $time < '18:30' => 'dusk',
            default => 'night',
        };
    }

    /** Goes into their links, so that browsers fetch them again after a change. */
    public static function version(): int
    {
        return max(array_map('filemtime', [...glob(public_path('images/clinic/*.webp')), ...glob(public_path('images/clinic/*.bin'))]));
    }
}
