<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * A medicine, supply or piece of equipment kept in the clinic.
 */
class StorageItem extends Model
{
    public const TYPES = ['medicine' => 'Medicine', 'supply' => 'Supply', 'equipment' => 'Equipment'];

    public const UNITS = ['tablets', 'capsules', 'sachets', 'lozenges', 'inhalers', 'nebules', 'bottles', 'tubes', 'pieces', 'pairs', 'packs', 'boxes', 'rolls'];

    public const MEDICINE_FIELDS = ['strength', 'how_to_take', 'side_effects', 'warnings'];

    public const EXPIRES_SOON_DAYS = 30;

    protected $fillable = [
        'type',
        'name',
        'other_names',
        'unit',
        'quantity',
        'low_stock_at',
        'expires_on',
        'location',
        'used_for',
        'strength',
        'how_to_take',
        'side_effects',
        'warnings',
        'notes',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'low_stock_at' => 'integer',
        'expires_on' => 'date',
    ];

    // "Paracetamol 500 mg"
    public function getTitleAttribute(): string
    {
        return trim("{$this->name} {$this->strength}");
    }

    // "15 mg / 25 mg". A number never wraps away from its unit, and "1 mg/mL" stays as it is.
    public function getStrengthLabelAttribute(): ?string
    {
        return $this->strength === null ? null : preg_replace(['~\s*/\s*(?=\d)~u', '~(\d)\s+(?=[\pL/%])~u'], [' / ', "$1\u{A0}"], $this->strength);
    }

    // "Tablet", "Capsule"
    public function getFormAttribute(): string
    {
        return ucfirst(Str::singular($this->unit));
    }

    // "1 tablet", "20 tablets"
    public function getAmountAttribute(): string
    {
        return number_format($this->quantity) . ' ' . ($this->quantity === 1 ? Str::singular($this->unit) : $this->unit);
    }

    public function getStockStatusAttribute(): string
    {
        return match (true) {
            $this->quantity === 0 => 'out',
            $this->quantity <= $this->low_stock_at => 'low',
            default => 'in_stock',
        };
    }

    // Null when there is nothing to warn about. With no stock left, there is nothing to throw away.
    public function getExpiryStatusAttribute(): ?string
    {
        return match (true) {
            ! $this->expires_on || $this->quantity === 0 => null,
            $this->expires_on->lt(today()) => 'expired',
            $this->expires_on->lte(today()->addDays(self::EXPIRES_SOON_DAYS)) => 'expiring',
            default => null,
        };
    }

    // The scopes below must agree with the two statuses above.

    // Includes items that are out of stock.
    public function scopeLow(Builder $query): void
    {
        $query->whereColumn('quantity', '<=', 'low_stock_at');
    }

    public function scopeOut(Builder $query): void
    {
        $query->where('quantity', 0);
    }

    public function scopeExpired(Builder $query): void
    {
        $query->where('quantity', '>', 0)->whereDate('expires_on', '<', today());
    }

    public function scopeExpiring(Builder $query): void
    {
        $query->where('quantity', '>', 0)
            ->whereDate('expires_on', '>=', today())
            ->whereDate('expires_on', '<=', today()->addDays(self::EXPIRES_SOON_DAYS));
    }
}
