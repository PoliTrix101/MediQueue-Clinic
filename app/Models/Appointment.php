<?php

namespace App\Models;

use App\Notifications\VisitUpdated;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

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
        'cancelled_by',
        'cancel_reason',
        'walk_in',
        'visit_type',
        'held_at',
        'draft',
    ];

    protected $casts = [
        'appointment_date' => 'date',
        'rescheduled_from' => 'datetime',
        'walk_in' => 'boolean',
        'held_at' => 'datetime',
        'draft' => 'array',
    ];

    // Medical notes, which only the nurse may read.
    protected $hidden = ['draft'];

    // Visits from today on that are not finished.
    public function scopeUpcoming(Builder $query): void
    {
        $query->whereIn('status', self::ACTIVE)->whereDate('appointment_date', '>=', today());
    }

    // Visits with a booked time. A walk-in has none: its time is when the nurse let the person in,
    // so it takes no slot and has no place or number in the queue.
    public function scopeBooked(Builder $query): void
    {
        $query->where('walk_in', false);
    }

    // The nurse left these students today for an emergency, and still has to go on with them.
    public function scopeOnHold(Builder $query): void
    {
        $query->where('status', 'in_consultation')->whereDate('held_at', today());
    }

    // A visit on hold is still an open consultation, so the queue and the other rules treat it as one.
    public function isOnHold(): bool
    {
        return $this->status === 'in_consultation' && $this->held_at !== null;
    }

    // For <x-status>
    public function shownStatus(): ?string
    {
        return $this->isOnHold() ? 'on_hold' : $this->status;
    }

    public function startsAt(): Carbon
    {
        return Carbon::parse($this->appointment_date->toDateString() . ' ' . $this->appointment_time);
    }

    public function hasEnded(): bool
    {
        return $this->startsAt()->addMinutes(self::SLOT_MINUTES)->isPast();
    }

    // When the nurse opened the visit.
    public function seenFrom(): Carbon
    {
        return $this->queueTicket?->called_at ?? $this->startsAt();
    }

    // The booked time has come and the student is not there. A visit that was opened can
    // only be a no-show from the next day on, because until then the student may be inside.
    // Somebody who walked in was there.
    public function canBeNoShow(): bool
    {
        return ! $this->walk_in && (($this->status === 'approved' && $this->startsAt()->isPast())
            || ($this->status === 'in_consultation' && $this->appointment_date->isBefore(today())));
    }

    public function studentCanCancel(): bool
    {
        return $this->status === 'pending' || ($this->status === 'approved' && $this->startsAt()->isFuture());
    }

    // The place of its time in the day: 8:00 is number 1, 8:30 is number 2. Students are
    // seen in order of time, so the numbers always follow the order of the queue.
    public function queueNumber(): int
    {
        $time = substr($this->appointment_time, 0, 5);

        return max(1, count(array_filter(self::SLOTS, fn ($slot) => $slot <= $time)));
    }

    // Puts news about this visit in the bell of its student or staff member.
    // $event is one of the kinds in VisitUpdated::LOOKS.
    public function notifyStudent(string $event): void
    {
        $this->student?->user?->notify(new VisitUpdated($this, $event));
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function clinicRecord(): HasOne
    {
        return $this->hasOne(ClinicRecord::class);
    }

    public function queueTicket(): HasOne
    {
        return $this->hasOne(QueueTicket::class);
    }
}