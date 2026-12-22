<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Appointment extends Model
{
    // Start times that can be booked. Each slot is 30 minutes, for one student.
    public const SLOTS = [
        '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00',
        '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    ];

    public const SLOT_MINUTES = 30;

    // Not finished yet, so it can still be moved.
    public const ACTIVE = ['pending', 'approved', 'in_consultation'];

    protected $fillable = [
        'student_id',
        'service_id',
        'appointment_date',
        'appointment_time',
        'reason',
        'status',
        'rescheduled_from',
        'reschedule_reason',
    ];

    protected $casts = [
        'appointment_date' => 'date',
        'rescheduled_from' => 'datetime',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function queueTicket(): HasOne
    {
        return $this->hasOne(QueueTicket::class);
    }
}