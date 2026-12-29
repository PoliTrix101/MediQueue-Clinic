<?php

namespace App\Notifications;

use App\Models\Appointment;
use Illuminate\Notifications\Notification;

/**
 * Tells a student or staff member, in the bell, what the nurse did with their visit.
 * Holds no medical information, because other people may see the screen.
 */
class VisitUpdated extends Notification
{
    // The icon and the page that each kind of news opens.
    public const LOOKS = [
        'approved' => ['icon' => 'check', 'route' => 'student.appointments'],
        'moved' => ['icon' => 'calendar', 'route' => 'student.appointments'],
        'called' => ['icon' => 'stethoscope', 'route' => 'user.dashboard'],
        'held' => ['icon' => 'clock', 'route' => 'user.dashboard'],
        'resumed' => ['icon' => 'stethoscope', 'route' => 'user.dashboard'],
        'completed' => ['icon' => 'record', 'route' => 'student.history'],
        'cancelled' => ['icon' => 'alert', 'route' => 'student.appointments'],
        'no_show' => ['icon' => 'clock', 'route' => 'student.appointments.create'],
        'unanswered' => ['icon' => 'clock', 'route' => 'student.appointments.create'],
    ];

    public function __construct(private Appointment $appointment, private string $event)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    // The words are saved as they are now, so later changes to the visit do not rewrite old news.
    public function toArray(object $notifiable): array
    {
        $when = $this->appointment->startsAt()->format('l, F j \a\t g:i A');
        $number = $this->appointment->queueTicket()->value('queue_number');

        [$title, $text, $message] = match ($this->event) {
            'approved' => ['Visit approved', "Your visit is on {$when}. Your queue number is {$number}.", null],
            'moved' => [
                'Visit moved',
                "Your visit is now on {$when}. " . ($number ? "Your queue number is {$number}." : 'It still needs approval.'),
                $this->appointment->reschedule_reason,
            ],
            'called' => ['It is your turn', 'The nurse is ready to see you. Please go to the clinic now.', null],
            'held' => ['The nurse has an emergency, please wait', 'Your visit is on hold and not cancelled. The nurse will continue with you after it.', null],
            'resumed' => ['It is your turn again', 'The nurse is ready to continue your visit. Please go to the clinic now.', null],
            'completed' => ['Visit finished', "The record of your visit on {$when} is in your medical history.", null],
            'cancelled' => ['Visit cancelled', "Your visit on {$when} was cancelled by the nurse.", $this->appointment->cancel_reason],
            'no_show' => ['Visit missed', "You did not come to your visit on {$when}. You can book again.", null],
            'unanswered' => ['Request not answered', "The clinic did not answer your request for {$when} in time. You can book again.", null],
        };

        return [
            'event' => $this->event,
            'appointment_id' => $this->appointment->id,
            'title' => $title,
            'text' => $text,
            'message' => $message,
        ];
    }
}
