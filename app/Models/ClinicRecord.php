<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class ClinicRecord extends Model
{
    use HasFactory;

    // The note boxes of the school's visit form, and what each is called for an illness or an injury.
    public const NOTES = [
        'illness' => [
            'symptoms' => 'Chief complaints',
            'assessment' => 'Diagnosis',
            'treatment' => 'Nursing management / Nurse notes',
            'medicine_given' => 'Medication given',
            'notes' => 'Additional notes',
        ],
        'injury' => [
            'symptoms' => 'Description of accident / injury',
            'assessment' => 'First aid assessment',
            'treatment' => 'First aid / Treatment',
            'notes' => 'Additional notes',
        ],
    ];

    public const CONSCIOUS_STATES = ['Fully conscious', 'Drowsy', 'Confused', 'Unconscious'];

    // The tick boxes of the visit form.
    public const CHECKS = [
        'disposition' => ['Returned to class', 'Rest', 'Sent home', 'For follow-up', 'For monitoring'],
        'pulse_quality' => ['Slow', 'Rapid', 'Strong', 'Weak', 'Regular', 'Irregular'],
        'respiration_quality' => ['Present', 'Absent', 'Gasping', 'Rapid', 'Slow'],
        'skin' => ['Normal', 'Pale', 'Flushed', 'Warm', 'Cold', 'Clammy'],
        'referred_to' => ['Parent/Guardian', 'EMS/Hospital', 'Back to class'],
    ];

    // Fields that belong to one kind of visit only.
    public const ONLY = [
        'illness' => ['medicine_given', 'temperature', 'blood_pressure', 'spo2', 'disposition', 'accompanied_by'],
        'injury' => ['conscious_state', 'pulse_quality', 'respiration_quality', 'skin', 'parents_notified', 'referred_to'],
    ];

    protected $fillable = [
        'visit_type',
        'time_in',
        'time_out',
        'pulse_rate',
        'respiration_rate',
        'temperature',
        'blood_pressure',
        'spo2',
        'disposition',
        'accompanied_by',
        'conscious_state',
        'pulse_quality',
        'respiration_quality',
        'skin',
        'parents_notified',
        'referred_to',
        'student_id',
        'appointment_id',
        'nurse_id',
        'visit_date',
        'chief_complaint',
        'symptoms',
        'assessment',
        'treatment',
        'medicine_given',
        'notes',
        'remarks',
    ];

    protected $casts = [
        'visit_date' => 'date',
        'disposition' => 'array',
        'pulse_quality' => 'array',
        'respiration_quality' => 'array',
        'skin' => 'array',
        'referred_to' => 'array',
        'parents_notified' => 'boolean',
    ];

    // Records from before the visit form keep their old labels.
    private function noteLabels(): array
    {
        return self::NOTES[$this->visit_type] ?? [
            'symptoms' => 'Symptoms',
            'assessment' => 'Diagnosis',
            'treatment' => 'Treatment',
            'notes' => 'Additional notes',
        ];
    }

    /** The nurse's notes with their labels. */
    public function noteDetails(): array
    {
        return collect($this->noteLabels())->mapWithKeys(fn ($label, $column) => [$label => $this->$column])->all();
    }

    /** The same notes for the patient, in plain words and without the empty ones. The complaint is the title there. */
    public function notesForPatient(): array
    {
        $labels = [
            'assessment' => $this->visit_type === 'injury' ? 'Assessment' : 'Diagnosis',
            'treatment' => 'Treatment',
            'medicine_given' => 'Medicine given',
            'notes' => 'Notes from the nurse',
        ];

        return collect($labels)
            ->intersectByKeys($this->noteLabels())
            ->map(fn ($label, $column) => ['label' => $label, 'text' => $this->$column])
            ->filter(fn ($note) => filled($note['text']))
            ->all();
    }

    /** When the visit began: the time that the nurse wrote down, or else the booked time. */
    public function startedAt(): ?Carbon
    {
        $time = $this->time_in ?? $this->appointment?->appointment_time;

        return $time ? Carbon::parse($this->visit_date->toDateString() . ' ' . $time) : null;
    }

    /** Vital signs, observations and what happened after the visit, with their labels. */
    public function visitDetails(): array
    {
        $list = fn (?array $values) => implode(', ', $values ?? []);
        $unit = fn ($value, string $unit) => $value === null ? null : $value . $unit;

        $rates = [
            'Pulse rate' => $unit($this->pulse_rate, ' per minute'),
            'Respiration rate' => $unit($this->respiration_rate, ' per minute'),
        ];

        return match ($this->visit_type) {
            'illness' => [
                'Temperature' => $unit($this->temperature, ' °C'),
                ...$rates,
                'Blood pressure' => $this->blood_pressure,
                'SpO2' => $unit($this->spo2, '%'),
                'Disposition' => $list($this->disposition),
                ...($this->accompanied_by ? ['Accompanied home by' => $this->accompanied_by] : []),
            ],
            'injury' => [
                'Conscious state' => $this->conscious_state,
                'Pulse' => $list($this->pulse_quality),
                ...$rates,
                'Respiration' => $list($this->respiration_quality),
                'Skin' => $list($this->skin),
                'Parents notified' => $this->parents_notified === null ? null : ($this->parents_notified ? 'Yes' : 'No'),
                'Referred to' => $list($this->referred_to),
            ],
            default => [],
        };
    }

    /** Everything the nurse can fill in, with its label. Empty values are null. */
    private function answers(): array
    {
        $time = fn (?string $time) => $time ? Carbon::parse($time)->format('g:i A') : null;

        return array_map(fn ($value) => filled($value) ? (string) $value : null, [
            'Type of visit' => $this->visit_type ? ucfirst($this->visit_type) : null,
            'Time in' => $time($this->time_in),
            'Time out' => $time($this->time_out),
            ...$this->noteDetails(),
            ...$this->visitDetails(),
        ]);
    }

    /** Changes a saved record, and keeps what it said before and who changed it. */
    public function correct(array $values, int $userId): void
    {
        // Both are read from the database, so that "38" and "38.0" count as the same.
        $before = $this->fresh()->answers();
        $this->update($values);
        $after = $this->fresh()->answers();

        $changes = collect(array_keys($before + $after))
            ->map(fn ($label) => ['label' => $label, 'from' => $before[$label] ?? null, 'to' => $after[$label] ?? null])
            ->filter(fn ($change) => $change['from'] !== $change['to'])
            ->values();

        if ($changes->isNotEmpty()) {
            $this->corrections()->create(['user_id' => $userId, 'details' => $changes->all()]);
        }
    }

    public function corrections(): HasMany
    {
        return $this->hasMany(ClinicRecordCorrection::class)->latest()->latest('id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function appointment(): BelongsTo
    {
        return $this->belongsTo(Appointment::class);
    }

    public function nurse(): BelongsTo
    {
        return $this->belongsTo(User::class, 'nurse_id');
    }
}
