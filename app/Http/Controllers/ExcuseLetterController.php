<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\User;
use Illuminate\Support\Carbon;

/*
 * A letter the student prints and shows to teachers, so that a clinic visit
 * during class is not marked as an absence. The Head Nurse and the Dean sign it.
 */
class ExcuseLetterController extends Controller
{
    public function show(Appointment $appointment)
    {
        $user = auth()->user();
        $student = $appointment->student;

        abort_unless($user->role === 'nurse' || $student?->user_id === $user->id, 403);

        // Only a finished visit proves that the student was at the clinic.
        // Staff have no classes, so the letter is only for students.
        abort_unless($appointment->status === 'completed' && $student && ! $student->position, 404);

        [$start, $end] = [$appointment->startsAt(), $appointment->startsAt()->addMinutes(Appointment::SLOT_MINUTES)];

        // A walk-in has no booked time, so the letter gives the times that the nurse wrote down.
        if ($appointment->walk_in) {
            $record = $appointment->clinicRecord;
            $start = $record?->time_in ? Carbon::parse($appointment->appointment_date->toDateString() . ' ' . $record->time_in) : $start;
            $end = $record?->time_out ? Carbon::parse($appointment->appointment_date->toDateString() . ' ' . $record->time_out) : null;
        }

        $headNurses = User::where('role', 'nurse')->where('nurse_position', 'Head Nurse')->limit(2)->pluck('name');

        return view('excuse-letter', [
            'appointment' => $appointment,
            'student' => $student,
            'start' => $start,
            'end' => $end,
            // With none or several, the name is written by hand.
            'headNurse' => $headNurses->count() === 1 ? $headNurses->first() : null,
            'dean' => config('clinic.dean'),
            'backUrl' => route($user->role === 'nurse' ? 'nurse.appointments' : 'student.appointments'),
        ]);
    }
}
