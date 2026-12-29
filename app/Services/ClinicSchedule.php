<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\DayOff;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * When a nurse is at the clinic. For each date, the first of these that says something counts:
 * a date that the nurse set, then a day off of the whole clinic, then the nurse's weekly days.
 * Only a date that was set before the day off was added gives way to it.
 */
class ClinicSchedule
{
    // The weekly days never end, so this is how far ahead students can book with them.
    public const DAYS_AHEAD = 30;

    // The nurse is warned when students cannot book further ahead than this.
    private const WARN_DAYS = 7;

    // What the pages say until a nurse has chosen the weekly days.
    public const USUAL_DAYS = [1, 2, 3, 4, 5];

    /**
     * Every date that has a schedule, in order. Without $from, the past is in it too.
     * ['2027-01-04' => ['closed' => null, 'nurses' => [['name' => 'Joy Reyes', 'status' => 'in']]]]
     */
    public function days(?Carbon $from = null, ?Carbon $to = null): Collection
    {
        $nurses = $this->nurses();
        $daysOff = DayOff::all();
        $set = DB::table('nurse_schedules')
            ->whereIn('nurse_id', $nurses->modelKeys())
            ->when($from, fn ($query) => $query->where('schedule_date', '>=', $from->toDateString()))
            ->when($to, fn ($query) => $query->where('schedule_date', '<=', $to->toDateString()))
            ->get(['nurse_id', 'schedule_date', 'status', 'updated_at'])
            ->reject(fn ($row) => $this->gaveWay($row, $daysOff))
            ->groupBy(fn ($row) => substr($row->schedule_date, 0, 10))
            ->map(fn ($day) => $day->pluck('status', 'nurse_id'));

        $dates = $set->keys()->flip();
        $first = $from?->isFuture() ? $from->copy() : today();
        $last = today()->addDays(self::DAYS_AHEAD);
        if ($to?->lt($last)) {
            $last = $to;
        }
        for ($date = $first; $date->lte($last); $date->addDay()) {
            $dates[$date->toDateString()] = true;
        }

        return $dates->sortKeys()
            ->map(function ($unused, $key) use ($nurses, $set, $daysOff) {
                $date = Carbon::parse($key);
                $dayOff = $daysOff->first(fn ($off) => $off->includes($date));

                $working = $nurses
                    ->map(fn ($nurse) => ['name' => $nurse->name, 'status' => $set->get($key)?->get($nurse->id) ?? ($dayOff ? null : $this->weekly($nurse, $date))])
                    ->filter(fn ($nurse) => $nurse['status'])
                    ->values();

                // One nurse who comes in on a holiday opens the clinic.
                return ['closed' => $working->contains('status', 'in') ? null : $dayOff?->name, 'nurses' => $working->all()];
            })
            ->filter(fn ($day) => $day['closed'] || $day['nurses']);
    }

    /** Each date from today on with the names of the nurses who are in. No names means closed, or every nurse is out. */
    public function availability(): Collection
    {
        return $this->days(today())->map(fn ($day) => $this->namesIn($day));
    }

    /** The days off among the dates that students can see: ['2027-01-01' => "New Year's Day"]. */
    public function closed(): Collection
    {
        return $this->days(today())->map(fn ($day) => $day['closed'])->filter();
    }

    /** For a visit that is booked already: is there nobody to see this student on that day? */
    public function isWithoutNurse(Carbon $date): bool
    {
        $day = $this->days($date, $date)->first();

        // A date that nobody has set says nothing, unless a nurse has weekly days: then this is not one of them.
        return $day ? $this->namesIn($day)->isEmpty() : $this->nurses()->contains(fn ($nurse) => $nurse->weekly_days !== null);
    }

    /**
     * What the nurse has to know about the schedule.
     * last: the last day that students can book, or null when they cannot book at all.
     * visits: booked visits on days without a nurse, as date => how many.
     */
    public function problems(): array
    {
        $timeLeft = Carbon::parse(collect(Appointment::SLOTS)->last())->isFuture();
        $last = $this->availability()
            ->filter(fn ($names, $date) => $names->isNotEmpty() && ($timeLeft || $date !== today()->toDateString()))
            ->keys()->last();

        return [
            'last' => $last ? Carbon::parse($last) : null,
            'soon' => $last && Carbon::parse($last)->lt(today()->addDays(self::WARN_DAYS)),
            'visits' => Appointment::booked()->upcoming()
                ->where('status', '!=', 'in_consultation')
                ->orderBy('appointment_date')
                ->get(['id', 'appointment_date', 'appointment_time', 'status'])
                ->reject(fn ($visit) => $visit->hasEnded())
                ->countBy(fn ($visit) => $visit->appointment_date->toDateString())
                ->filter(fn ($count, $date) => $this->isWithoutNurse(Carbon::parse($date))),
        ];
    }

    /** The weekly days of all nurses together, like "Monday to Friday" or "Monday, Tuesday and Friday". */
    public function openDaysText(string $language = 'en'): string
    {
        $days = $this->nurses()->pluck('weekly_days')->flatten()->filter()->unique()->sort()->values()->all() ?: self::USUAL_DAYS;
        $names = array_map(fn ($day) => trans("chatbot.weekdays.{$day}", [], $language), $days);

        if (count($days) > 2 && end($days) - $days[0] === count($days) - 1) {
            return trans('chatbot.days_from_to', ['first' => $names[0], 'last' => end($names)], $language);
        }

        return collect($names)->join(', ', ' ' . trans('chatbot.and', [], $language) . ' ');
    }

    /** The dates that this nurse set and that still count, as date => in or out. */
    public function setBy(User $nurse): Collection
    {
        $daysOff = DayOff::all();

        return DB::table('nurse_schedules')->where('nurse_id', $nurse->id)->orderBy('schedule_date')->get()
            ->reject(fn ($row) => $this->gaveWay($row, $daysOff))
            ->mapWithKeys(fn ($row) => [substr($row->schedule_date, 0, 10) => $row->status]);
    }

    // The newest choice counts: a day off closes the dates that were set before it.
    private function gaveWay(object $row, Collection $daysOff): bool
    {
        return $daysOff->contains(fn ($off) => $off->includes(Carbon::parse($row->schedule_date)) && (! $row->updated_at || $off->created_at->gt($row->updated_at)));
    }

    private function nurses(): Collection
    {
        return User::active()->where('role', 'nurse')->orderBy('name')->get(['id', 'name', 'weekly_days']);
    }

    // The weekly days say nothing about the past, because they can have been different then.
    private function weekly(User $nurse, Carbon $date): ?string
    {
        return $date->betweenIncluded(today(), today()->addDays(self::DAYS_AHEAD)) && in_array($date->dayOfWeekIso, $nurse->weekly_days ?? [], true) ? 'in' : null;
    }

    private function namesIn(array $day): Collection
    {
        return $day['closed'] ? collect() : collect($day['nurses'])->where('status', 'in')->pluck('name')->values();
    }
}
