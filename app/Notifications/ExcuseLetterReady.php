<?php

namespace App\Notifications;

use App\Models\Appointment;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells a student that the excuse letter for a finished visit can be printed.
 * Leaves out the reason for the visit and the diagnosis.
 */
class ExcuseLetterReady extends Notification
{
    public function __construct(private Appointment $appointment)
    {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your clinic excuse letter is ready')
            ->greeting("Hi {$this->appointment->student->first_name},")
            ->line("The excuse letter for your clinic visit on {$this->appointment->appointment_date->format('F j, Y')} is ready.")
            ->line('To get it, log in to MediQueue, open "My Appointments" and choose "Excuse letter" next to this visit.')
            ->action('Open excuse letter', route('student.appointments.letter', $this->appointment->id))
            ->line('Print the letter and have it signed by the Head Nurse and the Dean before you give it to your teacher. It is not valid without both signatures.')
            ->salutation('LLCC School Clinic');
    }
}
