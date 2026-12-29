<?php

namespace App\Http\Controllers;

use App\Models\ClinicRecord;
use App\Services\MonthlyReport;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * The monthly report that the nurse prints for the school. Only nurses open it, because it tells why people came.
 */
class NurseReportController extends Controller
{
    public function __invoke(Request $request)
    {
        // This month is always there, also before its first visit.
        $months = collect([today()->format('Y-m') => today()->format('F Y')])->union(ClinicRecord::months())->sortKeysDesc();
        $month = $request->query('month');
        $month = is_string($month) && $months->has($month) ? $month : today()->format('Y-m');

        return view('nurse.report', [
            'months' => $months,
            'month' => $month,
            'report' => new MonthlyReport(Carbon::parse("{$month}-01")),
        ]);
    }
}
