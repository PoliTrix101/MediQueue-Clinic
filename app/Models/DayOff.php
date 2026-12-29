<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/** One or more dates in a row on which the clinic is closed. */
class DayOff extends Model
{
    protected $table = 'days_off';

    protected $fillable = ['first_date', 'last_date', 'name', 'created_by'];

    protected $casts = ['first_date' => 'date', 'last_date' => 'date'];

    public function scopeComing(Builder $query): void
    {
        $query->whereDate('last_date', '>=', today())->orderBy('first_date')->orderBy('id');
    }

    public function includes(Carbon $date): bool
    {
        return $date->betweenIncluded($this->first_date, $this->last_date);
    }

    /** Like "Fri, Jan 1, 2027" or "Mar 22 – 27, 2027". */
    public function dates(): string
    {
        if ($this->first_date->eq($this->last_date)) {
            return $this->first_date->format('D, M j, Y');
        }

        $sameYear = $this->first_date->year === $this->last_date->year;
        $sameMonth = $sameYear && $this->first_date->month === $this->last_date->month;

        return $this->first_date->format($sameYear ? 'M j' : 'M j, Y') . ' – ' . $this->last_date->format($sameMonth ? 'j, Y' : 'M j, Y');
    }
}
