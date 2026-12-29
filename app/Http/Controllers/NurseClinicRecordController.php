<?php

namespace App\Http\Controllers;

use App\Models\ClinicRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class NurseClinicRecordController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(array_fill_keys(['search', 'type', 'course', 'year', 'section', 'when'], 'nullable|string'));

        $search = $request->input('search');
        $class = [$request->input('course'), $request->input('year'), $request->input('section')];
        $type = array_key_exists((string) $request->input('type'), ClinicRecord::NOTES) ? $request->input('type') : 'all';
        $dates = $this->dates($request->input('when'));

        $matches = ClinicRecord::with('student')
            ->when($search || array_filter($class, 'filled'), fn ($query) => $query
                ->whereHas('student', fn ($student) => $student->search($search)->inClass(...$class)))
            ->when($dates, fn ($query) => $query->whereBetween('visit_date', $dates));

        $types = [
            'all' => $matches,
            'illness' => $matches->clone()->where('visit_type', 'illness'),
            'injury' => $matches->clone()->where('visit_type', 'injury'),
        ];

        return view('nurse.clinic-records', [
            'type' => $type,
            'counts' => array_map(fn ($records) => $records->count(), $types),
            'months' => $this->months(),
            'records' => $types[$type]->clone()
                ->latest('visit_date')
                ->latest()
                ->latest('id')
                ->paginate(20)
                ->withQueryString(),
        ]);
    }

    public function show($id)
    {
        $record = ClinicRecord::with(['student', 'appointment', 'nurse', 'corrections.user'])->findOrFail($id);

        return view('nurse.clinic-record-show', compact('record'));
    }

    /** The first and last moment of "today", "week" or a month like "2026-12". Null means any date. */
    private function dates(?string $when): ?array
    {
        return match (true) {
            $when === 'today' => [today(), today()->endOfDay()],
            $when === 'week' => [today()->startOfWeek(), today()->endOfWeek()],
            (bool) preg_match('/^\d{4}-(0[1-9]|1[0-2])$/D', (string) $when) => [
                Carbon::parse("{$when}-01"),
                Carbon::parse("{$when}-01")->endOfMonth(),
            ],
            default => null,
        };
    }

    /** The months that have records, newest first: "2026-12" => "December 2026". */
    private function months(): Collection
    {
        return ClinicRecord::distinct()
            ->orderByDesc('visit_date')
            ->pluck('visit_date')
            ->mapWithKeys(fn (Carbon $date) => [$date->format('Y-m') => $date->format('F Y')]);
    }
}
