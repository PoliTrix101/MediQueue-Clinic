<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * How often a player gave a wrong answer, or none, about one medicine.
 */
class LibraryMiss extends Model
{
    protected $table = 'library_misses';

    protected $fillable = ['user_id', 'library_medicine_id', 'times'];

    protected $attributes = ['times' => 0];

    protected $casts = ['times' => 'integer'];

    public function medicine(): BelongsTo
    {
        return $this->belongsTo(LibraryMedicine::class, 'library_medicine_id');
    }
}
