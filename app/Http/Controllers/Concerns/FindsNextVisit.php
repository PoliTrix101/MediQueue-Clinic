<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Appointment;
use App\Models\QueueTicket;
use App\Models\Student;

/*
| The student's next visit and their place in the queue. Shared by the dashboard,
| the chatbot and the notice in the games, so all always give the same answer.
*/
trait FindsNextVisit
{
    // Gives appointment, queue, currentQueue, peopleAhead and runningLate.
    private function nextVisit(Student $student): array
    {
        $visits = Appointment::with('queueTicket')
            ->where('student_id', $student->id)
            ->whereIn('status', Appointment::ACTIVE)
            ->whereDate('appointment_date', '>=', today())
            ->orderBy('appointment_date')
            ->orderBy('appointment_time')
            ->get();

        // A missed visit stays open until the nurse closes it, and the student can already book a new one.
        // So a visit whose time is over only counts while the clinic is late, or when there is no other.
        $appointment = $visits->firstWhere('status', 'in_consultation')
            ?? $visits->first(fn ($visit) => ! $visit->hasEnded() || $this->placeInQueue($visit)['runningLate'])
            ?? $visits->first();

        return ['appointment' => $appointment] + $this->placeInQueue($appointment);
    }

    // Gives queue, currentQueue, peopleAhead and runningLate.
    private function placeInQueue(?Appointment $appointment): array
    {
        $queue = $appointment?->queueTicket;
        $currentQueue = null;
        $peopleAhead = 0;
        $runningLate = false;

        if ($queue) {
            // Queue numbers restart every day, so only the same day is compared.
            $sameDay = fn ($query) => $query->whereDate('appointment_date', $appointment->appointment_date);

            $currentQueue = QueueTicket::where('status', 'in_consultation')
                ->whereHas('appointment', $sameDay)
                ->latest('called_at')
                ->first();

            // Students are seen in order of appointment time.
            $peopleAhead = $queue->status !== 'waiting' ? 0 : Appointment::where('status', 'approved')
                ->where($sameDay)
                ->where('appointment_time', '<', $appointment->appointment_time)
                ->count();

            // The booked time has come, but the nurse is still with an earlier student.
            // A later student being seen means this one missed their turn, so the clinic is not late.
            $runningLate = $queue->status === 'waiting'
                && $appointment->appointment_date->setTimeFromTimeString($appointment->appointment_time)->isPast()
                && Appointment::where('status', 'in_consultation')
                    ->where($sameDay)
                    ->where('appointment_time', '<', $appointment->appointment_time)
                    ->exists();
        }

        return compact('queue', 'currentQueue', 'peopleAhead', 'runningLate');
    }
}
