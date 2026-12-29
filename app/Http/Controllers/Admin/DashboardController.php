<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use App\Services\Backup;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class DashboardController extends Controller
{
    // In the order that a visit goes through them. The colors are those of the status badges.
    private const STATUSES = [
        'pending' => ['Pending', 'warn'],
        'approved' => ['Approved', 'info'],
        'in_consultation' => ['In consultation', 'info'],
        'completed' => ['Completed', 'ok'],
        'cancelled' => ['Cancelled', 'bad'],
        'no_show' => ['No-show', 'bad'],
    ];

    // Courses with fewer students than these are counted together.
    private const COURSES_SHOWN = 6;

    public function index(Request $request, Backup $backup)
    {
        $years = $this->years();
        $year = in_array((int) $request->query('year'), $years, true) ? (int) $request->query('year') : now()->year;
        $visits = $this->visitsIn($year);

        return view('admin.dashboard', [
            'totalUsers' => User::active()->count(),
            'totalStudents' => Student::registered()->notStaff()->count(),
            'totalStaff' => Student::registered()->staff()->count(),
            'totalNurses' => User::active()->where('role', 'nurse')->count(),
            'years' => $years,
            'year' => $year,
            'totalVisits' => $visits->sum('total'),
            'months' => $this->perMonth($visits),
            'statuses' => $this->perStatus($visits),
            'weekdays' => $this->perWeekday($visits),
            'courses' => $this->perCourse(),
            'recentAppointments' => Appointment::latest()->take(5)->get(),
            'backups' => $backup->isOn() ? $backup->all() : null,
            'backupProblem' => $backup->isOn() ? $backup->problem() : null,
        ]);
    }

    // Every year with an appointment, and always this year. The newest comes first.
    private function years(): array
    {
        $dates = collect([now(), Appointment::min('appointment_date'), Appointment::max('appointment_date')])
            ->filter()
            ->map(fn ($date) => Carbon::parse($date)->year);

        return range($dates->max(), $dates->min());
    }

    // One row for each day, status and way of booking. The graphs add these up, so they always agree.
    private function visitsIn(int $year): Collection
    {
        return Appointment::toBase()
            ->whereYear('appointment_date', $year)
            ->selectRaw('appointment_date, status, walk_in, COUNT(*) AS total')
            ->groupBy('appointment_date', 'status', 'walk_in')
            ->get()
            ->map(fn ($row) => [
                'date' => Carbon::parse($row->appointment_date),
                'status' => $row->status,
                'walk_in' => (bool) $row->walk_in,
                'total' => (int) $row->total,
            ]);
    }

    private function perMonth(Collection $visits): array
    {
        return array_map(function (int $month) use ($visits) {
            $inMonth = $visits->filter(fn ($visit) => $visit['date']->month === $month);

            return [
                'label' => Carbon::create(2000, $month)->format('F'),
                'values' => [
                    $inMonth->where('walk_in', false)->sum('total'),
                    $inMonth->where('walk_in', true)->sum('total'),
                ],
            ];
        }, range(1, 12));
    }

    private function perStatus(Collection $visits): array
    {
        return array_map(fn (string $status) => [
            'label' => self::STATUSES[$status][0],
            'value' => $visits->where('status', $status)->sum('total'),
            'tone' => self::STATUSES[$status][1],
        ], array_keys(self::STATUSES));
    }

    // Monday to Friday always, and a weekend day only if somebody came.
    private function perWeekday(Collection $visits): array
    {
        return collect(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
            ->map(fn (string $day, int $i) => [
                'label' => $day,
                'value' => $visits->filter(fn ($visit) => $visit['date']->dayOfWeekIso === $i + 1)->sum('total'),
            ])
            ->filter(fn (array $day, int $i) => $i < 5 || $day['value'])
            ->values()
            ->all();
    }

    // Students type their course themselves, so "bsit" and "BSIT" are the same one.
    private function perCourse(): array
    {
        $courses = Student::registered()->notStaff()->toBase()->pluck('course')
            ->map(fn (?string $course) => trim((string) $course))
            ->groupBy(fn (string $course) => mb_strtolower($course))
            ->sortByDesc(fn (Collection $same) => $same->count());

        $missing = $courses->pull('')?->count();
        $others = $courses->slice(self::COURSES_SHOWN)->sum(fn (Collection $same) => $same->count());

        return $courses->take(self::COURSES_SHOWN)
            ->map(fn (Collection $same) => [
                'label' => $same->first(),
                'value' => $same->count(),
                'href' => route('admin.students.index', ['course' => $same->first()]),
            ])
            ->values()
            ->when($others, fn ($rows) => $rows->push(['label' => 'Other courses', 'value' => $others]))
            ->when($missing, fn ($rows) => $rows->push(['label' => 'No course written yet', 'value' => $missing, 'tone' => 'none']))
            ->all();
    }
}
