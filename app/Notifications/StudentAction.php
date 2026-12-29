<?php

namespace App\Notifications;

use App\Models\Appointment;
use Illuminate\Notifications\Notification;

/**
 * Tells the nurses, in the bell, that a student or staff member booked or cancelled a visit.
 * It leaves out the reason of the visit, because other people may see the screen.
 */
class StudentAction extends Notification
{
    // The same as VisitUpdated::LOOKS. The names differ from the ones there, because one list shows both.
    public const LOOKS = [
        'requested' => ['icon' => 'calendar', 'route' => 'nurse.appointments'],
        'withdrawn' => ['icon' => 'undo', 'route' => 'nurse.appointments'],
    ];

    public function __construct(private Appointment $appointment, private string $event)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $when = $this->appointment->startsAt()->format('l, F j \a\t g:i A');
        $name = $this->appointment->student->name;

        [$title, $text] = match ($this->event) {
            'requested' => ['New visit request', "{$name} asked for {$when}. Approve, move or cancel it."],
            'withdrawn' => ['Visit cancelled', "{$name} cancelled the visit on {$when}."],
        };

        return [
            'event' => $this->event,
            'appointment_id' => $this->appointment->id,
            'title' => $title,
            'text' => $text,
            'message' => null,
        ];
    }
}
