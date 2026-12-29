<?php

namespace App\Models;

use App\Notifications\StudentAction;
use App\Notifications\VisitUpdated;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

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

    // A request that was not answered before its day was over can no longer be approved, so it is closed.
    public static function closeUnanswered(): void
    {
        $old = fn () => static::where('status', 'pending')->where('appointment_date', '<', today()->toDateString());

        foreach ($old()->get() as $visit) {
            // Of two pages that open at the same moment, only one closes it and tells the student.
            $closed = $old()->whereKey($visit->id)->update([
                'status' => 'cancelled',
                'cancel_reason' => 'The clinic did not answer this request in time. You can book again.',
            ]);

            // Older than a week is no news any more.
            if ($closed && $visit->appointment_date->gte(today()->subWeek())) {
                $visit->notifyStudent('unanswered');
            }
        }
    }

    // For an account that goes into the archive. A visit that has started stays open, because the nurse must finish it.
    public static function cancelBookingsOf(Student $student): void
    {
        foreach (static::where('student_id', $student->id)->upcoming()->where('status', '!=', 'in_consultation')->lockForUpdate()->get() as $visit) {
            $visit->update(['status' => 'cancelled', 'cancel_reason' => 'Your account was archived, so this visit was cancelled.']);
            $visit->queueTicket()->update(['status' => 'cancelled']);
        }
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

    // Only a finished visit proves that the student was at the clinic.
    // Staff have no classes, so the letter is only for students.
    public function hasLetter(): bool
    {
        return $this->status === 'completed' && $this->student && ! $this->student->position;
    }

    // Printed on the excuse letter, such as 2026-00012.
    public function letterNumber(): string
    {
        return $this->appointment_date->format('Y') . '-' . str_pad($this->id, 5, '0', STR_PAD_LEFT);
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

    // Its time is over, but the nurse has neither finished it nor marked it as a no-show.
    public function isLeftOpen(): bool
    {
        return $this->canBeNoShow() || ($this->status === 'in_consultation' && $this->appointment_date->isBefore(today()));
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

    // Puts it in the bell of every nurse. $event is one of the kinds in StudentAction::LOOKS.
    public function notifyNurses(string $event): void
    {
        Notification::send(User::active()->where('role', 'nurse')->get(), new StudentAction($this, $event));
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