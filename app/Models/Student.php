<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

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
        'section',
        'contact_number',
        'date_of_birth',
        'address',
        'emergency_name',
        'emergency_relationship',
        'emergency_contact',
        'guardian_name',
        'guardian_contact',
         'profile_photo',
    ];

    protected $casts = [
        'date_of_birth' => 'date',
    ];

    public const CONTACT_MESSAGES = [
        'emergency_name.*' => 'Enter the name of your emergency contact, up to 100 letters.',
        'emergency_relationship.*' => 'Enter how your emergency contact is related to you, up to 50 letters.',
        'emergency_contact.*' => 'Enter the contact number of your emergency contact, up to 30 characters.',
        'guardian_name.*' => 'Enter the name of your parent or guardian, up to 100 letters.',
        'guardian_contact.*' => 'Enter the contact number of your parent or guardian, up to 30 characters.',
    ];

    // The emergency contact and parent or guardian. Every student must give all of these.
    public const CONTACT_RULES = [
        'emergency_name' => ['required', 'string', 'max:100'],
        'emergency_relationship' => ['required', 'string', 'max:50'],
        'emergency_contact' => ['required', 'string', 'max:30'],
        'guardian_name' => ['required', 'string', 'max:100'],
        'guardian_contact' => ['required', 'string', 'max:30'],
    ];

    // The class of a student. Staff have none.
    public const CLASS_RULES = [
        'course' => ['nullable', 'string', 'max:100'],
        'year_level' => ['nullable', 'string', 'max:50'],
        'section' => ['nullable', 'string', 'max:50'],
    ];

    // Students from before these fields existed still have to give them. Staff do not.
    public function needsContacts(): bool
    {
        return ! $this->position
            && collect(self::CONTACT_RULES)->keys()->contains(fn ($field) => blank($this->$field));
    }

    // Lets pages use $student->name.
    public function getNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    /**
     * Gives an account its clinic profile. Call it inside a transaction.
     *
     * A nurse may have made that profile already, for somebody who walked in without an account. It holds
     * medical records, and an ID is easy to know, so the name must fit too. $provenName is therefore a name
     * that the person cannot simply type: the one of the school Google account, or of an ID the admin checked.
     *
     * Gives null when the ID belongs to somebody else.
     */
    public static function giveTo(User $user, array $details, string $provenName): ?self
    {
        $profile = static::where('student_id', $details['student_id'])->lockForUpdate()->first();

        if (! $profile) {
            return $user->student()->create($details);
        }

        $sameKind = filled($profile->position) === filled($details['position'] ?? null);

        if ($profile->user_id || ! $sameKind || ! $profile->isCalled($provenName)) {
            return null;
        }

        // What the nurse wrote stays where the new details are empty.
        $profile->update(['user_id' => $user->id] + array_filter($details, 'filled'));

        return $profile;
    }

    // Compares whole words, so "Ana Cruz" fits "Ana Marie Dela Cruz". One word in common is not enough.
    private function isCalled(string $name): bool
    {
        $words = fn (string $text) => array_unique(preg_split('/[^a-z0-9]+/', Str::lower(Str::ascii($text)), -1, PREG_SPLIT_NO_EMPTY));
        [$mine, $theirs] = [$words($this->name), $words($name)];
        $shared = count(array_intersect($mine, $theirs));

        return $shared >= 2 && $shared === min(count($mine), count($theirs));
    }

    // Leaves out people whom only the nurse knows, from a walk-in without an account.
    public function scopeRegistered(Builder $query): void
    {
        $query->whereNotNull('user_id');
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

    // Every word must be found in the name or ID, so "Ana Cruz" and "Cruz, Ana" both work.
    // $others are matched from the start of a word only, so "Ana" does not find "Management".
    public function scopeSearch(Builder $query, ?string $search, array $others = []): void
    {
        foreach (preg_split('/[\s,]+/', (string) $search, -1, PREG_SPLIT_NO_EMPTY) as $word) {
            $query->where(fn ($match) => $match
                ->whereAny(['student_id', 'first_name', 'last_name'], 'like', "%{$word}%")
                ->when($others, fn ($match) => $match
                    ->orWhereAny($others, 'like', "{$word}%")
                    ->orWhereAny($others, 'like', "% {$word}%")));
        }
    }

    // Students type these themselves, so "3rd year" and "3rd Year" count as the same.
    public function scopeInClass(Builder $query, ?string $course, ?string $year, ?string $section = null): void
    {
        foreach (['course' => $course, 'year_level' => $year, 'section' => $section] as $column => $value) {
            if (filled($value)) {
                $query->whereRaw("LOWER(TRIM({$column})) = ?", [mb_strtolower(trim($value))]);
            }
        }
    }

    // The courses, year levels or sections students have, for a filter list.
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