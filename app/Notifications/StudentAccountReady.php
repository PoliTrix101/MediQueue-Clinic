<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells a new student that the account is ready. Holds no medical information.
 */
class StudentAccountReady extends Notification
{
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your MediQueue account is ready')
            ->greeting("Hi {$notifiable->student->first_name},")
            ->line('Your student account in MediQueue, the LLCC School Clinic system, was created.')
            ->line("Student ID: {$notifiable->student->student_id}")
            ->line('You can now book a clinic visit. To log in, choose "Continue with Google" and use this email address.')
            ->action('Open MediQueue', route('login'))
            ->line('If you did not create this account, please tell the school clinic.')
            ->salutation('LLCC School Clinic');
    }
}
