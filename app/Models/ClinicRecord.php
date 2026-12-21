<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClinicRecord extends Model
{
    use HasFactory;

    protected $fillable = [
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
    ];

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
