<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Student;
use App\Models\Appointment;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index()
    {
        // ============================
        // TOTAL USERS
        // ============================

        $totalUsers = User::count();

        // ============================
        // TOTAL STUDENTS
        // ============================

        $totalStudents = Student::registered()->notStaff()->count();

        // ============================
        // TOTAL STAFF
        // ============================

        $totalStaff = Student::registered()->staff()->count();

        // ============================
        // TOTAL NURSES
        // ============================

        $totalNurses = User::where('role', 'nurse')->count();

        // ============================
        // TOTAL ADMIN
        // ============================

        $totalAdmins = User::where('role', 'admin')->count();

        // ============================
        // APPOINTMENT STATISTICS
        // ============================

        $totalAppointments = Appointment::count();

        $pendingAppointments = Appointment::where('status', 'pending')->count();

        $approvedAppointments = Appointment::where('status', 'approved')->count();

        $inConsultationAppointments = Appointment::where('status', 'in_consultation')->count();

        $completedAppointments = Appointment::where('status', 'completed')->count();

        $cancelledAppointments = Appointment::where('status', 'cancelled')->count();

        $noShowAppointments = Appointment::where('status', 'no_show')->count();

        // ============================
        // MONTHLY APPOINTMENTS
        // ============================

        $monthlyAppointments = Appointment::select(
                DB::raw('MONTH(appointment_date) as month'),
                DB::raw('COUNT(*) as total')
            )
            ->whereYear('appointment_date', now()->year)
            ->groupBy(DB::raw('MONTH(appointment_date)'))
            ->orderBy(DB::raw('MONTH(appointment_date)'))
            ->get();

        // ============================
        // MONTH NAMES FOR CHART
        // ============================

        $monthLabels = [];
        $monthData = [];

        for ($month = 1; $month <= 12; $month++) {

            $monthLabels[] = date('F', mktime(0, 0, 0, $month, 1));

            $record = $monthlyAppointments
                ->firstWhere('month', $month);

            $monthData[] = $record ? $record->total : 0;
        }

        // ============================
        // RECENT APPOINTMENTS
        // ============================

        $recentAppointments = Appointment::latest()
            ->take(5)
            ->get();

        // ============================
        // RETURN DASHBOARD
        // ============================

        return view('admin.dashboard', compact(
            'totalUsers',
            'totalStudents',
            'totalStaff',
            'totalNurses',
            'totalAdmins',

            'totalAppointments',
            'pendingAppointments',
            'approvedAppointments',
            'inConsultationAppointments',
            'completedAppointments',
            'cancelledAppointments',
            'noShowAppointments',

            'monthLabels',
            'monthData',

            'recentAppointments'
        ));
    }
}