<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A book in the library of Educational Horror Mode. Not the clinic's stock: that is StorageItem.
 */
class LibraryMedicine extends Model
{
    // Every question has four choices, so the game cannot do with fewer.
    public const MINIMUM = 4;

    protected $fillable = ['name', 'drug_class', 'definition', 'common_use'];

    public function misses(): HasMany
    {
        return $this->hasMany(LibraryMiss::class);
    }
}
