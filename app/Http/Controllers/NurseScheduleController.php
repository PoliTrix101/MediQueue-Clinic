<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\DayOff;
use App\Services\ClinicSchedule;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class NurseScheduleController extends Controller
{
    public function nurseSchedule(ClinicSchedule $clinic)
    {
        $nurse = auth()->user();

        return view('nurse.schedule', compact('nurse') + [
            'dates' => $clinic->setBy($nurse),
            'daysOff' => DayOff::coming()->get(),
            'schedule' => $clinic->problems(),
        ]);
    }

    /** The days that this nurse is in every week. */
    public function saveWeekly(Request $request)
    {
        $request->validate(['days' => 'array', 'days.*' => 'integer|between:1,7']);

        $days = collect($request->input('days', []))->map(fn ($day) => (int) $day)->unique()->sort()->values()->all();
        $request->user()->forceFill(['weekly_days' => $days])->save();

        return redirect()->route('nurse.schedule')->with('success', $days
            ? 'Your weekly days are saved. Students can book up to ' . ClinicSchedule::DAYS_AHEAD . ' days ahead.'
            : 'You have no weekly days now. Students can only book on the dates that you set in the calendar.');
    }

    public function saveSchedule(Request $request)
    {
        $request->validate([
            'schedule_date' => 'required|date_format:Y-m-d',
            'status' => 'required|in:in,out,weekly',
        ]);

        $nurse = auth()->user();

        $existing = DB::table('nurse_schedules')
            ->where('nurse_id', $nurse->id)
            ->where('schedule_date', $request->schedule_date)
            ->first();

        // Back to what the weekly days or the day off say about this date.
        if ($request->status === 'weekly') {
            DB::table('nurse_schedules')->where('id', $existing?->id)->delete();
        } elseif ($existing) {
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
        if (app(ClinicSchedule::class)->isWithoutNurse(Carbon::parse($request->schedule_date))) {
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

    public function studentSchedule(ClinicSchedule $clinic)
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

        $days = $clinic->days();

        return view(
            'student.nurse-schedule',
            compact('nurses', 'days')
        );
    }
}

