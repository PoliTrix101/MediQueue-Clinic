<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One correction of a finished clinic record: a list of label, from and to.
 */
class ClinicRecordCorrection extends Model
{
    protected $fillable = ['user_id', 'details'];

    protected $casts = ['details' => 'array'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
