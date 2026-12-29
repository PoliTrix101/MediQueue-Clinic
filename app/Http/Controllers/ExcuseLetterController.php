<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/*
 * A letter the student prints and shows to teachers, so that a clinic visit
 * during class is not marked as an absence. The Head Nurse and the Dean sign it.
 */
class ExcuseLetterController extends Controller
{
    public function show(Request $request, Appointment $appointment)
    {
        $user = $request->user();
        $student = $appointment->student;

        abort_unless($user->role === 'nurse' || $student?->user_id === $user->id, 403);

        abort_unless($appointment->hasLetter(), 404);

        $headNurses = User::active()->where('role', 'nurse')->where('nurse_position', 'Head Nurse')->limit(2)->pluck('name');
        $back = match (true) {
            $user->role !== 'nurse' => ['Back to appointments', route('student.appointments')],
            $request->boolean('check') => ['Back to the letter check', route('nurse.letters', ['number' => $appointment->letterNumber()])],
            default => ['Back to appointments', route('nurse.appointments')],
        };

        return view('excuse-letter', $this->times($appointment) + [
            'appointment' => $appointment,
            'student' => $student,
            // With none or several, the name is written by hand.
            'headNurse' => $headNurses->count() === 1 ? $headNurses->first() : null,
            'dean' => config('clinic.dean'),
            'back' => $back,
        ]);
    }

    /*
     * A teacher asks if a letter is real, and the nurse types its number. A copied number is real too,
     * so the page shows what the letter must say. The reason for the visit stays out of it.
     */
    public function check(Request $request)
    {
        $typed = is_string($request->query('number')) ? trim(mb_substr($request->query('number'), 0, 40)) : '';

        // "2026-00012", "2026 12", "202600012" and "Letter no. 2026-00012" are all the same letter.
        $isNumber = preg_match('/^\D*(\d{4})(?|\D+(\d{1,9})|(\d{5,9}))\D*$/', $typed, $parts) === 1;
        $visit = $isNumber
            ? Appointment::with(['student', 'clinicRecord.corrections'])->whereYear('appointment_date', $parts[1])->find((int) $parts[2])
            : null;
        $visit = $visit?->hasLetter() ? $visit : null;

        return view('nurse.letter-check', ($visit ? $this->times($visit) : []) + [
            'typed' => $typed,
            'isNumber' => $isNumber,
            'visit' => $visit,
            // A letter that was printed before a correction still has the old times.
            'oldTimes' => collect($visit?->clinicRecord?->corrections)
                ->flatMap(fn ($correction) => collect($correction->details)
                    ->whereIn('label', ['Time in', 'Time out'])
                    ->map(fn ($change) => $change + ['date' => $correction->created_at])),
        ]);
    }

    /** The booked time, and the hours that the nurse wrote down. */
    private function times(Appointment $appointment): array
    {
        [$start, $end] = [$appointment->startsAt(), $appointment->startsAt()->addMinutes(Appointment::SLOT_MINUTES)];

        // The times that the nurse wrote down. The clinic can be late, so they may differ from the booked time.
        $record = $appointment->clinicRecord;
        $seenAt = $record?->time_in ? Carbon::parse($appointment->appointment_date->toDateString() . ' ' . $record->time_in) : null;
        $seenUntil = $record?->time_out ? Carbon::parse($appointment->appointment_date->toDateString() . ' ' . $record->time_out) : null;

        // A walk-in has no booked time.
        if ($appointment->walk_in) {
            [$start, $end] = [$seenAt ?? $start, $seenUntil];
        }

        return compact('start', 'end', 'seenAt', 'seenUntil');
    }
}
