<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * A medicine or supply that the nurse took from storage for one visit.
 */
class GivenItem extends Model
{
    protected $fillable = ['storage_item_id', 'name', 'unit', 'quantity'];

    protected $casts = ['quantity' => 'integer'];

    // "2 tablets"
    public function getAmountAttribute(): string
    {
        return number_format($this->quantity) . ' ' . ($this->quantity === 1 ? Str::singular($this->unit) : $this->unit);
    }

    public function record(): BelongsTo
    {
        return $this->belongsTo(ClinicRecord::class, 'clinic_record_id');
    }

    public function storageItem(): BelongsTo
    {
        return $this->belongsTo(StorageItem::class);
    }
}
