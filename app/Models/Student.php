<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;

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

    // Students type these themselves, so "3rd year" and "3rd Year" count as the same.
    public function scopeInClass(Builder $query, ?string $course, ?string $year): void
    {
        foreach (['course' => $course, 'year_level' => $year] as $column => $value) {
            if (filled($value)) {
                $query->whereRaw("LOWER(TRIM({$column})) = ?", [mb_strtolower(trim($value))]);
            }
        }
    }

    // The courses or year levels students have, for a filter list.
    public static function choicesFor(string $column): Collection
    {
        return static::notStaff()
            ->whereNotNull($column)
            ->distinct()
            ->pluck($column)
            ->map(fn ($value) => trim($value))
            ->filter()
            ->sort(SORT_NATURAL | SORT_FLAG_CASE)
            ->unique(fn ($value) => mb_strtolower($value))
            ->values();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}