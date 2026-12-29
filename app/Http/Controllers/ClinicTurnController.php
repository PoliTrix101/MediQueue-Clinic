<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ChecksAppointmentSlots;
use App\Http\Controllers\Concerns\FindsNextVisit;
use App\Models\Appointment;
use App\Models\Student;
use App\Services\ClinicSchedule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Tells somebody who plays while they wait that the clinic needs them (resources/js/maze/turn.js asks this).
 * Only about their own visit, and never why they come, because other people may see the screen.
 */
class ClinicTurnController extends Controller
{
    use ChecksAppointmentSlots;
    use FindsNextVisit;

    // Minutes before the booked time. Who is next goes earlier, because the nurse may be ready before that time.
    private const SOON = 10;

    private const NEXT = 30;

    public function __invoke(Request $request): JsonResponse
    {
        $student = $request->user()->student; // nurses and admins have no visits

        return response()->json(['notice' => $student ? $this->notice($student) : null])
            ->header('Cache-Control', 'no-store, private');
    }

    /** The key is another one for every call and every new time, so each of them pops up once. */
    private function notice(Student $student): ?array
    {
        // Somebody who walked in is already with the nurse, so only booked visits count.
        $visits = Appointment::with('queueTicket')
            ->booked()
            ->where('student_id', $student->id)
            ->whereDate('appointment_date', today())
            ->whereIn('status', ['approved', 'in_consultation'])
            ->orderBy('appointment_time')
            ->get();

        // The nurse has opened the visit. That is also when the bell says it.
        if ($called = $visits->firstWhere('status', 'in_consultation')) {
            if ($called->isOnHold()) {
                return [
                    'key' => "hold-{$called->id}-{$called->held_at->timestamp}",
                    'title' => 'The nurse has an emergency, please wait',
                    'text' => 'Your visit is on hold and not cancelled. The nurse will continue with you after it.',
                    'number' => $called->queueTicket?->queue_number,
                ];
            }

            return [
                // The visit changes when it is called and when it goes on after an emergency.
                'key' => "turn-{$called->id}-{$called->updated_at?->timestamp}",
                'title' => 'It is your turn',
                'text' => 'The nurse is ready to see you. Please go to the clinic now.',
                'number' => $called->queueTicket?->queue_number,
            ];
        }

        foreach ($visits as $visit) {
            ['peopleAhead' => $ahead, 'runningLate' => $late] = $this->placeInQueue($visit);

            if ($visit->hasEnded() && ! $late) {
                continue; // missed. There may be a later one today.
            }
            if (now()->lt($visit->startsAt()->subMinutes($ahead ? self::SOON : self::NEXT)) || $this->nobodyIsIn()) {
                return null;
            }

            return [
                'key' => "soon-{$visit->id}-{$visit->startsAt()->timestamp}",
                'title' => 'Time to go to the clinic',
                'text' => "Your visit is at {$visit->startsAt()->format('g:i A')}. " . match (true) {
                    $late => 'The clinic is running late, so you may have to wait there.',
                    $ahead === 0 => 'You are next in the queue.',
                    $ahead === 1 => 'One person is ahead of you.',
                    default => "{$ahead} people are ahead of you.",
                },
                'number' => $visit->queueTicket?->queue_number,
            ];
        }

        return null;
    }

    // Every nurse of today is out. The dashboard then asks students to wait for a new schedule.
    private function nobodyIsIn(): bool
    {
        return app(ClinicSchedule::class)->isWithoutNurse(today());
    }
}
