<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One time that an account went into the archive, and when it came back. See User::archive.
 */
class AccountArchive extends Model
{
    public const OTHER = 'Other reason';

    // The first ones are for students, and the second ones for staff and nurses.
    private const REASONS = [
        'user' => ['Graduated', 'Transferred to another school', 'Stopped studying'],
        'work' => ['Resigned', 'Retired', 'Contract ended'],
    ];

    public $timestamps = false;

    protected $guarded = ['id'];

    protected $casts = [
        'archived_at' => 'datetime',
        'restored_at' => 'datetime',
    ];

    public static function reasonsFor(User $user): array
    {
        return [...self::REASONS[$user->role === 'user' ? 'user' : 'work'], 'Duplicate account', self::OTHER];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function archivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'archived_by');
    }

    public function restoredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'restored_by');
    }
}
