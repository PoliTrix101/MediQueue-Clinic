<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Appointment;
use App\Models\Student;
use Closure;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/*
| The rules for choosing a date and time. Shared by students who book and
| nurses who reschedule, so both follow the same rules.
*/
trait ChecksAppointmentSlots
{
    /*
    | Every scheduled date from today on, with the names of the nurses who are
    | in. The list of names is empty when every scheduled nurse is out. Dates
    | that no nurse has set are left out.
    */
    private function nurseAvailability()
    {
        return DB::table('nurse_schedules')
            ->join('users', 'nurse_schedules.nurse_id', '=', 'users.id')
            ->where('users.role', 'nurse')
            ->whereNull('users.archived_at')
            ->where('schedule_date', '>=', today()->toDateString())
            ->orderBy('schedule_date')
            ->orderBy('users.name')
            ->get(['schedule_date', 'status', 'users.name'])
            ->groupBy('schedule_date')
            ->map(fn ($day) => $day->where('status', 'in')->pluck('name'));
    }

    // Each date with its booked times. Only the times are shared, never who booked them.
    private function bookedTimes()
    {
        return Appointment::booked()
            ->whereDate('appointment_date', '>=', today())
            ->where('status', '!=', 'cancelled')
            ->orderBy('appointment_time')
            ->get(['appointment_date', 'appointment_time'])
            ->groupBy(fn ($appointment) => $appointment->appointment_date->toDateString())
            ->map(fn ($day) => $day->map(fn ($appointment) => substr($appointment->appointment_time, 0, 5))->unique()->values());
    }

    private function slotRules(): array
    {
        return [
            'appointment_date' => [
                'bail',
                'required',
                'date_format:Y-m-d',
                'after_or_equal:today',
                function ($attribute, $value, $fail) {
                    $nurses = $this->nurseAvailability()->get($value);

                    if (! $nurses?->isNotEmpty()) {
                        $fail('No nurse is available on that date. Please choose an available date.');
                    }
                },
            ],

            'appointment_time' => [
                'required',
                'date_format:H:i',
                function ($attribute, $value, $fail) {
                    if (! in_array($value, Appointment::SLOTS, true)) {
                        $fail('Please choose one of the 30-minute times in the list.');
                    }
                },
            ],
        ];
    }

    // A student has one open booking at a time, so nobody can fill the whole day.
    // A visit whose time is over does not count, so a student who missed it can book again.
    private function openVisit(Student $student, ?int $except = null): ?Appointment
    {
        return Appointment::where('student_id', $student->id)
            ->when($except, fn ($query) => $query->whereKeyNot($except))
            ->booked()
            ->upcoming()
            ->orderBy('appointment_date')
            ->orderBy('appointment_time')
            ->get()
            ->first(fn ($visit) => $visit->status === 'in_consultation' || ! $visit->hasEnded());
    }

    // Runs $save only when the time is still ahead and nobody has booked it.
    private function takeSlot(string $date, string $time, Closure $save)
    {
        $slot = Carbon::parse($date . ' ' . $time);

        if ($slot->isPast()) {
            throw ValidationException::withMessages([
                'appointment_time' => 'That time has already passed. Please choose a later time.',
            ]);
        }

        // The lock stops two people taking the same time at the same moment.
        return Cache::lock('appointment-slot:' . $slot->format('Y-m-d-H-i'), 10)->block(5, function () use ($slot, $save) {
            $taken = Appointment::booked()
                ->whereDate('appointment_date', $slot->toDateString())
                ->whereTime('appointment_time', $slot->format('H:i:s'))
                ->where('status', '!=', 'cancelled')
                ->exists();

            if ($taken) {
                throw ValidationException::withMessages([
                    'appointment_time' => 'That time is already booked. Please choose another time.',
                ]);
            }

            return $save();
        });
    }
}
