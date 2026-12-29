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
            ->booked()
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

            // The booked time has come, but the nurse is still with an earlier student or with a walk-in.
            // A later student being seen means this one missed their turn, so the clinic is not late.
            $runningLate = $queue->status === 'waiting'
                && $appointment->startsAt()->isPast()
                && (Appointment::booked()
                    ->where('status', 'in_consultation')
                    ->where($sameDay)
                    ->where('appointment_time', '<', $appointment->appointment_time)
                    ->exists() || $this->waitsForWalkIn($appointment));
        }

        return compact('queue', 'currentQueue', 'peopleAhead', 'runningLate');
    }

    /*
    | A walk-in has no place in the queue, so its time does not tell who goes first. It holds up a student who
    | was still waiting when it began, and not one who had missed their turn before that. A student waits for
    | their own half hour, and for another one each time the nurse is done with somebody who went before them.
    */
    private function waitsForWalkIn(Appointment $visit): bool
    {
        $seen = Appointment::with('queueTicket', 'clinicRecord')
            ->whereDate('appointment_date', $visit->appointment_date)
            ->whereIn('status', ['in_consultation', 'completed'])
            ->get();

        $walkInIsOpen = $seen->contains(fn ($other) => $other->walk_in && $other->status === 'in_consultation');
        $laterOneWasSeen = $seen->contains(fn ($other) => ! $other->walk_in && $other->startsAt()->gt($visit->startsAt()));

        if (! $walkInIsOpen || $laterOneWasSeen) {
            return false;
        }

        $waitsUntil = $visit->startsAt()->addMinutes(Appointment::SLOT_MINUTES);

        foreach ($seen->sortBy(fn ($other) => $other->seenFrom()) as $other) {
            if ($other->seenFrom()->gt($waitsUntil)) {
                return false;
            }
            if ($other->status === 'in_consultation') {
                return true;
            }
            // The record is saved when the nurse is done.
            if ($done = $other->clinicRecord?->created_at) {
                $waitsUntil = max($waitsUntil, $done->copy()->addMinutes(Appointment::SLOT_MINUTES));
            }
        }

        return false;
    }
}
