<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\DB;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    // The Head Nurse signs the excuse letters.
    public const NURSE_POSITIONS = ['Clinic Nurse', 'Head Nurse', 'School Nurse', 'Clinic Assistant'];

    public const ARCHIVED_MESSAGE = 'This account is in the archive, so it cannot be used. If this is a mistake, ask the MediQueue admin.';

    public const PRIVACY_RULES = ['privacy' => 'accepted'];

    public const PRIVACY_MESSAGES = ['privacy.accepted' => 'Tick the box if you agree. MediQueue may not keep your details without your permission.'];

    protected $fillable = [
    'name',
    'email',
    'password',
    'role',
    'must_change_password',
];

    protected $casts = [
        'must_change_password' => 'boolean',
        'archived_at' => 'datetime',
        'privacy_agreed_at' => 'datetime',
        'weekly_days' => 'array',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];
    // The first answer is kept, because it shows since when the clinic had permission.
    public function agreeToPrivacy(): void
    {
        if (! $this->privacy_agreed_at) {
            $this->forceFill(['privacy_agreed_at' => now()])->save();
        }
    }

    public function dashboardRoute(): string
    {
        return match ($this->role) {
            'admin' => 'admin.dashboard',
            'nurse' => 'nurse.dashboard',
            default => 'user.dashboard',
        };
    }

    public function student(): HasOne
{
    return $this->hasOne(Student::class);
}

    /*
    |--------------------------------------------------------------------------
    | ARCHIVE
    |--------------------------------------------------------------------------
    |
    | For people who left LLCC. They cannot log in and are not in any list, but
    | their clinic records stay, and the admin can restore the account.
    |
    */

    public function archives(): HasMany
    {
        return $this->hasMany(AccountArchive::class);
    }

    // Who archived this account and why, while it is in the archive.
    public function currentArchive(): HasOne
    {
        return $this->hasOne(AccountArchive::class)->whereNull('restored_at');
    }

    public function isArchived(): bool
    {
        return $this->archived_at !== null;
    }

    public function scopeActive(Builder $query): void
    {
        $query->whereNull('archived_at');
    }

    public function scopeArchived(Builder $query): void
    {
        $query->whereNotNull('archived_at');
    }

    // Gives false when the account was in the archive already.
    public function archive(self $by, string $reason, ?string $note = null): bool
    {
        return DB::transaction(function () use ($by, $reason, $note) {
            if (static::lockForUpdate()->findOrFail($this->id)->isArchived()) {
                return false;
            }

            $this->forceFill(['archived_at' => now(), 'remember_token' => null] + ($this->role === 'nurse' ? ['nurse_status' => 'out'] : []))->save();
            $this->archives()->create(['reason' => $reason, 'note' => $note, 'archived_by' => $by->id, 'archived_at' => $this->archived_at]);

            if ($this->student) {
                Appointment::cancelBookingsOf($this->student);
            }

            return true;
        });
    }

    // Gives false when the account was not in the archive.
    public function restoreAccount(self $by): bool
    {
        return DB::transaction(function () use ($by) {
            if (! static::lockForUpdate()->findOrFail($this->id)->isArchived()) {
                return false;
            }

            $this->forceFill(['archived_at' => null])->save();
            $this->archives()->whereNull('restored_at')->update(['restored_by' => $by->id, 'restored_at' => now()]);

            return true;
        });
    }

    // For a new account with an email that is already used. The admin may not find that account, because it is in no list.
    public static function emailUsedMessage(?string $email, string $otherwise): string
    {
        return static::archived()->where('email', $email)->exists()
            ? 'This email belongs to an account in the archive. Restore that account instead.'
            : $otherwise;
    }

    // Every word must be found in the name, email or school ID, so "Cruz Ana" also finds Ana Cruz.
    public function scopeSearch(Builder $query, ?string $search): void
    {
        foreach (preg_split('/[\s,]+/', (string) $search, -1, PREG_SPLIT_NO_EMPTY) as $word) {
            $query->where(fn ($match) => $match
                ->whereAny(['name', 'email'], 'like', "%{$word}%")
                ->orWhereHas('student', fn ($student) => $student->where('student_id', 'like', "%{$word}%")));
        }
    }
}

