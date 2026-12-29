<?php

namespace App\Services;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\GivenItem;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * The totals of one month in the clinic, from the finished visits. It never gives names,
 * because the printed report leaves the clinic.
 */
class MonthlyReport
{
    public readonly Carbon $start;

    public readonly Carbon $end;

    private Collection $records;

    public function __construct(Carbon $month)
    {
        $this->start = $month->copy()->startOfMonth();
        $this->end = $this->start->copy()->endOfMonth();
        $this->records = ClinicRecord::with(['student:id,position', 'appointment:id,walk_in', 'givenItems'])
            ->whereBetween('visit_date', [$this->start, $this->end])
            ->get();
    }

    public function isOver(): bool
    {
        return $this->end->isPast();
    }

    /** "December 1 to 30, 2026". The month of today goes up to today. */
    public function period(): string
    {
        $last = $this->isOver() ? $this->end : today();

        return $last->day === 1 ? $last->format('F j, Y') : $this->start->format('F j') . ' to ' . $last->format('j, Y');
    }

    /** Label => number */
    public function totals(): array
    {
        $count = fn (callable $test) => $this->records->filter($test)->count();
        $untyped = $count(fn ($record) => ! $record->visit_type);

        return [
            'Finished visits' => $this->records->count(),
            'Visits by students' => $count(fn ($record) => ! $record->student?->position),
            'Visits by staff' => $count(fn ($record) => (bool) $record->student?->position),
            'Illness' => $count(fn ($record) => $record->visit_type === 'illness'),
            'Injury' => $count(fn ($record) => $record->visit_type === 'injury'),
            ...($untyped ? ['Illness or injury not marked' => $untyped] : []),
            'Walk-in' => $count(fn ($record) => (bool) $record->appointment?->walk_in),
            'Sent home' => $count(fn ($record) => in_array('Sent home', $record->disposition ?? [], true)),
            'Sent to a hospital' => $count(fn ($record) => in_array('EMS/Hospital', $record->referred_to ?? [], true)),
            'Booked but did not come' => Appointment::where('status', 'no_show')
                ->whereBetween('appointment_date', [$this->start, $this->end])
                ->count(),
        ];
    }

    /** Complaint => number of visits, the most common first. A visit with a fever and a cough counts in both. */
    public function complaints(): Collection
    {
        return $this->records
            ->flatMap(fn ($record) => $this->complaintsOf($record))
            ->countBy()
            ->sortKeys()
            ->sortDesc();
    }

    /** The records whose complaint has no group in config/clinic.php. */
    public function unsorted(): Collection
    {
        return $this->records->filter(fn ($record) => $this->complaintsOf($record) === [])->sortBy('visit_date');
    }

    private function complaintsOf(ClinicRecord $record): array
    {
        $words = ' ' . trim(preg_replace('/[^\pL\pN]+/u', ' ', Str::lower((string) $record->symptoms))) . ' ';
        // "headac*" is the start of a word, anything else is a whole word.
        $has = fn (string $keyword) => str_contains($words, ' ' . (str_ends_with($keyword, '*') ? rtrim($keyword, '*') : "{$keyword} "));

        return array_keys(array_filter(
            config('clinic.complaints'),
            fn (array $keywords, string $name) => (bool) ($record->visit_type === 'injury' && $name === 'Injury or wound') || array_filter($keywords, $has),
            ARRAY_FILTER_USE_BOTH
        ));
    }

    /** What was taken from storage: a list of name, amount and visits, the most used first. */
    public function given(): Collection
    {
        return $this->records
            ->flatMap->givenItems
            ->groupBy(fn (GivenItem $item) => "{$item->name}|{$item->unit}")
            ->map(function (Collection $items) {
                $total = new GivenItem(['name' => $items[0]->name, 'unit' => $items[0]->unit, 'quantity' => $items->sum('quantity')]);

                return ['name' => $total->name, 'amount' => $total->amount, 'quantity' => $total->quantity, 'visits' => $items->unique('clinic_record_id')->count()];
            })
            ->sortBy([['quantity', 'desc'], ['name', 'asc']])
            ->values();
    }

    /** Visits where the nurse typed a medicine that did not come from storage. */
    public function typedMedicine(): int
    {
        return $this->records->filter(fn ($record) => filled($record->medicine_given))->count();
    }
}
