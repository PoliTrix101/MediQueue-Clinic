<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Student extends Model
{
    protected $fillable = [
        'user_id',
        'student_id',
        'first_name',
        'last_name',
        'position',
        'course',
        'year_level',
        'contact_number',
        'date_of_birth',
        'address',
         'profile_photo',
    ];

    protected $casts = [
        'date_of_birth' => 'date',
    ];

    // Lets pages use $student->name.
    public function getNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    // Janitors and admin staff also have a clinic profile here, with a position.
    public function scopeStaff(Builder $query): void
    {
        $query->whereNotNull('position');
    }

    public function scopeNotStaff(Builder $query): void
    {
        $query->whereNull('position');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}