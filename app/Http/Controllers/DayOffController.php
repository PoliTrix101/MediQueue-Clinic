<?php

namespace App\Http\Controllers;

use App\Models\DayOff;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Days on which the clinic is closed for everybody. Every nurse can change them. */
class DayOffController extends Controller
{
    public function store(Request $request)
    {
        $request->mergeIfMissing(['last_date' => null]);
        $values = $request->validate([
            'name' => 'required|string|max:60',
            'first_date' => 'bail|required|date_format:Y-m-d|after_or_equal:today|before:+2 years',
            'last_date' => 'bail|nullable|date_format:Y-m-d|after_or_equal:first_date|before:+2 years',
        ], [
            'name.required' => 'Write why the clinic is closed, such as the name of the holiday.',
            'first_date.after_or_equal' => 'Choose today or a later date.',
            'last_date.after_or_equal' => 'The last day cannot be before the first day.',
            '*.before' => 'Choose a date in the next two years.',
        ], ['first_date' => 'first day', 'last_date' => 'last day']);

        $day = new DayOff($values);
        $day->last_date ??= $day->first_date;

        if ($same = DayOff::whereDate('first_date', '<=', $day->first_date)->whereDate('last_date', '>=', $day->last_date)->first()) {
            return back()->withInput()->withErrors(['first_date' => "This is already a day off: {$same->name}."]);
        }

        $day->created_by = $request->user()->id;
        $day->save();

        return redirect()->route('nurse.schedule')->with('success', "Day off added: {$day->name}, {$day->dates()}.");
    }

    /** Adds the holidays of the next twelve months that are on the same date every year. */
    public function holidays(Request $request)
    {
        $daysOff = DayOff::coming()->get();
        $added = 0;

        foreach (config('clinic.holidays') as $name => $when) {
            $date = Carbon::parse("{$when} " . now()->year)->startOfDay();
            if ($date->lt(today())) {
                $date = Carbon::parse("{$when} " . (now()->year + 1))->startOfDay();
            }

            if ($daysOff->contains(fn ($off) => $off->includes($date))) {
                continue;
            }

            DayOff::create(['name' => $name, 'first_date' => $date, 'last_date' => $date, 'created_by' => $request->user()->id]);
            $added++;
        }

        return redirect()->route('nurse.schedule')->with('success', $added
            ? "{$added} " . ($added === 1 ? 'holiday was' : 'holidays were') . ' added. Remove those on which the clinic is open.'
            : 'All of these holidays are in the list already.');
    }

    public function destroy(DayOff $dayOff)
    {
        $dayOff->delete();

        return redirect()->route('nurse.schedule')->with('success', "{$dayOff->name} is no longer a day off.");
    }
}
