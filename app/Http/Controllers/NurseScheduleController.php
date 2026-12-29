<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ChecksAppointmentSlots;
use App\Models\Appointment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NurseScheduleController extends Controller
{
    use ChecksAppointmentSlots;

    public function nurseSchedule()
    {
        $nurse = auth()->user();

        $schedules = DB::table('nurse_schedules')
            ->where('nurse_id', $nurse->id)
            ->orderBy('schedule_date', 'asc')
            ->get();

        return view('nurse.schedule', compact('schedules', 'nurse'));
    }

    public function saveSchedule(Request $request)
    {
        $request->validate([
            'schedule_date' => 'required|date_format:Y-m-d',
            'status' => 'required|in:in,out',
        ]);

        $nurse = auth()->user();

        $existing = DB::table('nurse_schedules')
            ->where('nurse_id', $nurse->id)
            ->where('schedule_date', $request->schedule_date)
            ->first();

        if ($existing) {
            DB::table('nurse_schedules')
                ->where('id', $existing->id)
                ->update([
                    'status' => $request->status,
                    'updated_at' => now(),
                ]);
        } else {
            DB::table('nurse_schedules')
                ->insert([
                    'nurse_id' => $nurse->id,
                    'schedule_date' => $request->schedule_date,
                    'status' => $request->status,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
        }

        // With no nurse left on that day, the visits already booked need a new schedule.
        if ($this->nurseAvailability()->get($request->schedule_date)?->isEmpty()) {
            $visits = Appointment::upcoming()->whereDate('appointment_date', $request->schedule_date)->count();

            if ($visits) {
                return redirect()
                    ->route('nurse.appointments', ['date' => $request->schedule_date])
                    ->with('success', 'Nurse schedule updated successfully.')
                    ->with('error', 'No nurse is in on this day, but ' . ($visits === 1 ? '1 visit is' : "{$visits} visits are")
                        . ' still booked. Please reschedule or cancel below.');
            }
        }

        return redirect()
            ->route('nurse.schedule')
            ->with('success', 'Nurse schedule updated successfully.');
    }

    public function studentSchedule()
    {
        $nurses = DB::table('users')
            ->where('role', 'nurse')
            ->whereNull('archived_at')
            ->select(
                'id',
                'name',
                'profile_photo',
                'nurse_status',
                'nurse_position'
            )
            ->orderBy('name', 'asc')
            ->get();

        $schedules = DB::table('nurse_schedules')
            ->join(
                'users',
                'nurse_schedules.nurse_id',
                '=',
                'users.id'
            )
            ->select(
                'nurse_schedules.*',
                'users.name as nurse_name',
                'users.nurse_position',
                'users.nurse_status'
            )
            ->whereNull('users.archived_at')
            ->orderBy('nurse_schedules.schedule_date', 'asc')
            ->get();

        return view(
            'student.nurse-schedule',
            compact('nurses', 'schedules')
        );
    }
}

