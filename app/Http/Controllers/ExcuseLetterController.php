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

        $start = Carbon::parse($appointment->appointment_date->toDateString() . ' ' . $appointment->appointment_time);

        $headNurses = User::where('role', 'nurse')->where('nurse_position', 'Head Nurse')->limit(2)->pluck('name');

        return view('excuse-letter', [
            'appointment' => $appointment,
            'student' => $student,
            'start' => $start,
            'end' => $start->copy()->addMinutes(Appointment::SLOT_MINUTES),
            // With none or several, the name is written by hand.
            'headNurse' => $headNurses->count() === 1 ? $headNurses->first() : null,
            'dean' => config('clinic.dean'),
            'backUrl' => route($user->role === 'nurse' ? 'nurse.appointments' : 'student.appointments'),
        ]);
    }
}
