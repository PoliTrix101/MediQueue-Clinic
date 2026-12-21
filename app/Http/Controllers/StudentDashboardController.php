<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\QueueTicket;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class StudentDashboardController extends Controller
{
    /*
    |--------------------------------------------------------------------------
    | Get Logged-in Student
    |--------------------------------------------------------------------------
    */

    private function getStudent()
    {
        $user = auth()->user();

        if (!$user) {
            abort(401, 'You must be logged in.');
        }

        $student = $user->student;

        if (!$student) {
            abort(403, 'This account does not have a student profile.');
        }

        return $student;
    }


    /*
    |--------------------------------------------------------------------------
    | Student Dashboard
    |--------------------------------------------------------------------------
    */

    public function dashboard()
    {
        $student = $this->getStudent();


        /*
        |--------------------------------------------------------------------------
        | Count ALL Appointments
        |--------------------------------------------------------------------------
        |
        | This counts every appointment belonging to the logged-in student.
        |
        */

        $appointments = Appointment::where(
            'student_id',
            $student->id
        )->count();


        /*
        |--------------------------------------------------------------------------
        | Get Nearest Upcoming Appointment
        |--------------------------------------------------------------------------
        */

        $appointment = Appointment::where(
            'student_id',
            $student->id
        )
            ->whereIn('status', [
                'pending',
                'approved',
                'in_consultation'
            ])
            ->whereDate('appointment_date', '>=', today())
            ->orderBy('appointment_date')
            ->orderBy('appointment_time')
            ->first();


        /*
        |--------------------------------------------------------------------------
        | Get Queue Details For That Appointment
        |--------------------------------------------------------------------------
        |
        | Queue numbers restart every day, so only the same day is compared.
        |
        */

        $queue = $appointment?->queueTicket;
        $currentQueue = null;
        $peopleAhead = 0;

        if ($queue) {

            $sameDay = fn ($query) => $query->whereDate(
                'appointment_date',
                $appointment->appointment_date
            );

            $currentQueue = QueueTicket::where('status', 'in_consultation')
                ->whereHas('appointment', $sameDay)
                ->latest('called_at')
                ->first();

            // Students are seen in order of appointment time.
            $peopleAhead = $queue->status !== 'waiting' ? 0 : Appointment::where('status', 'approved')
                ->where($sameDay)
                ->where('appointment_time', '<', $appointment->appointment_time)
                ->count();
        }


        /*
        |--------------------------------------------------------------------------
        | Get Nurses
        |--------------------------------------------------------------------------
        */

        $nurses = DB::table('users')
            ->where(
                'role',
                'nurse'
            )
            ->select(
                'id',
                'name',
                'profile_photo',
                'nurse_status',
                'nurse_position'
            )
            ->orderBy(
                'name',
                'asc'
            )
            ->get();


        /*
        |--------------------------------------------------------------------------
        | Get Nurse Calendar Schedules
        |--------------------------------------------------------------------------
        */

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
            ->orderBy(
                'nurse_schedules.schedule_date',
                'asc'
            )
            ->get();


        /*
        |--------------------------------------------------------------------------
        | Send Data To Student Dashboard
        |--------------------------------------------------------------------------
        */

        return view(
            'student.dashboard',
            compact(
                'student',
                'appointments',
                'appointment',
                'queue',
                'currentQueue',
                'peopleAhead',
                'nurses',
                'schedules'
            )
        );
    }


    /*
    |--------------------------------------------------------------------------
    | My Appointments
    |--------------------------------------------------------------------------
    */

    public function appointments()
    {
        $student = $this->getStudent();

        $appointments = Appointment::with(
            'queueTicket'
        )
            ->where(
                'student_id',
                $student->id
            )
            ->latest()
            ->get();

        return view(
            'student.appointments',
            compact('appointments')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Nurse Availability
    |--------------------------------------------------------------------------
    |
    | Every scheduled date from today on, with the names of the nurses who are
    | in. The list of names is empty when every scheduled nurse is out. Dates
    | that no nurse has set are left out.
    |
    */

    private function nurseAvailability()
    {
        return DB::table('nurse_schedules')
            ->join('users', 'nurse_schedules.nurse_id', '=', 'users.id')
            ->where('users.role', 'nurse')
            ->where('schedule_date', '>=', today()->toDateString())
            ->orderBy('schedule_date')
            ->orderBy('users.name')
            ->get(['schedule_date', 'status', 'users.name'])
            ->groupBy('schedule_date')
            ->map(fn ($day) => $day->where('status', 'in')->pluck('name'));
    }


    /*
    |--------------------------------------------------------------------------
    | Book Appointment Page
    |--------------------------------------------------------------------------
    */

    public function createAppointment()
    {
        $student = $this->getStudent();
        $availability = $this->nurseAvailability();

        // Only the times are shared, never who booked them.
        $booked = Appointment::whereDate('appointment_date', '>=', today())
            ->where('status', '!=', 'cancelled')
            ->orderBy('appointment_time')
            ->get(['appointment_date', 'appointment_time'])
            ->groupBy(fn ($appointment) => $appointment->appointment_date->toDateString())
            ->map(fn ($day) => $day->map(fn ($appointment) => substr($appointment->appointment_time, 0, 5))->unique()->values());

        return view(
            'student.book-appointment',
            compact('student', 'availability', 'booked')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Save Appointment
    |--------------------------------------------------------------------------
    */

    public function storeAppointment(Request $request)
    {
        $student = $this->getStudent();

        $validated = $request->validate([

            'appointment_date' => [
                'bail',
                'required',
                'date_format:Y-m-d',
                'after_or_equal:today',
                function ($attribute, $value, $fail) {
                    $nurses = $this->nurseAvailability()->get($value);

                    if (! $nurses?->isNotEmpty()) {
                        $fail('No nurse is available on that date. Please choose an available date.');
                    }
                },
            ],

            'appointment_time' => [
                'required',
                'date_format:H:i',
                function ($attribute, $value, $fail) {
                    if (! in_array($value, Appointment::SLOTS, true)) {
                        $fail('Please choose one of the 30-minute times in the list.');
                    }
                },
            ],

            'reason' => [
                'nullable',
                'string',
                'max:1000',
            ],

        ]);


        $slot = Carbon::parse(
            $validated['appointment_date'] . ' ' . $validated['appointment_time']
        );

        if ($slot->isPast()) {
            throw ValidationException::withMessages([
                'appointment_time' => 'That time has already passed. Please choose a later time.',
            ]);
        }

        // The lock stops two students taking the same time at the same moment.
        Cache::lock('appointment-slot:' . $slot->format('Y-m-d-H-i'), 10)->block(5, function () use ($student, $validated, $slot) {
            $taken = Appointment::whereDate('appointment_date', $slot->toDateString())
                ->whereTime('appointment_time', $slot->format('H:i:s'))
                ->where('status', '!=', 'cancelled')
                ->exists();

            if ($taken) {
                throw ValidationException::withMessages([
                    'appointment_time' => 'That time is already booked. Please choose another time.',
                ]);
            }

            Appointment::create([

                'student_id' =>
                    $student->id,

                'appointment_date' =>
                    $validated['appointment_date'],

                'appointment_time' =>
                    $validated['appointment_time'],

                'reason' =>
                    $validated['reason'] ?? null,

                'status' =>
                    'pending',

            ]);
        });


        return redirect()
            ->route('student.appointments')
            ->with(
                'success',
                'Appointment request submitted successfully.'
            );
    }


    /*
    |--------------------------------------------------------------------------
    | My Queue
    |--------------------------------------------------------------------------
    */

    public function queue()
    {
        $student = $this->getStudent();


        /*
        | Get student's active queue
        */

        $queue = QueueTicket::whereHas(
            'appointment',
            function ($query) use ($student) {

                $query->where(
                    'student_id',
                    $student->id
                );

            }
        )
            ->whereIn('status', [
                'waiting',
                'called',
                'in_consultation'
            ])
            ->with('appointment')
            ->first();


        /*
        | Get currently called queue
        */

        $currentQueue = QueueTicket::where(
            'status',
            'called'
        )
            ->orderBy('queue_number')
            ->first();


        /*
        | Calculate people ahead
        */

        $peopleAhead = 0;


        if ($queue) {

            $peopleAhead = QueueTicket::where(
                'status',
                'waiting'
            )
                ->where(
                    'queue_number',
                    '<',
                    $queue->queue_number
                )
                ->count();
        }


        return view(
            'student.queue',
            compact(
                'queue',
                'currentQueue',
                'peopleAhead'
            )
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Medical History
    |--------------------------------------------------------------------------
    */

    public function history()
    {
        $student = $this->getStudent();


        $records = ClinicRecord::with(
            'appointment'
        )
            ->where(
                'student_id',
                $student->id
            )
            ->latest()
            ->get();


        return view(
            'student.history',
            compact('records')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Profile
    |--------------------------------------------------------------------------
    */

    public function profile()
    {
        $student = $this->getStudent();

        return view(
            'student.profile',
            compact('student')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Update Profile + Profile Picture
    |--------------------------------------------------------------------------
    */

    public function updateProfile(Request $request)
    {
        $student = $this->getStudent();


        $validated = $request->validate([

            'first_name' => [
                'required',
                'string',
                'max:100',
            ],

            'last_name' => [
                'required',
                'string',
                'max:100',
            ],

            'course' => [
                'nullable',
                'string',
                'max:100',
            ],

            'year_level' => [
                'nullable',
                'string',
                'max:50',
            ],

            'contact_number' => [
                'nullable',
                'string',
                'max:30',
            ],

            'date_of_birth' => [
                'nullable',
                'date',
            ],

            'address' => [
                'nullable',
                'string',
                'max:255',
            ],

            'profile_photo' => [
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048',
            ],

        ]);


        /*
        |--------------------------------------------------------------------------
        | Upload New Profile Picture
        |--------------------------------------------------------------------------
        */

        if ($request->hasFile('profile_photo')) {

            /*
            | Delete old photo
            */

            if (
                $student->profile_photo &&
                Storage::disk('public')->exists(
                    $student->profile_photo
                )
            ) {

                Storage::disk('public')->delete(
                    $student->profile_photo
                );
            }


            /*
            | Save new photo
            */

            $validated['profile_photo'] =
                $request
                    ->file('profile_photo')
                    ->store(
                        'profile-photos',
                        'public'
                    );
        }


        /*
        |--------------------------------------------------------------------------
        | Update Student
        |--------------------------------------------------------------------------
        */

        $student->update(
            $validated
        );


        return back()->with(
            'success',
            'Profile updated successfully.'
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Cancel Appointment
    |--------------------------------------------------------------------------
    */

    public function cancelAppointment(
        Appointment $appointment
    ) {

        $student = $this->getStudent();


        /*
        | Prevent cancelling another student's appointment
        */

        abort_unless(
            $appointment->student_id === $student->id,
            403
        );


        /*
        | Only pending appointments can be cancelled
        */

        $cancelled = Appointment::whereKey($appointment->id)
            ->where('status', 'pending')
            ->update(['status' => 'cancelled']);

        if (! $cancelled) {
            return back()->with(
                'error',
                'Only pending appointments can be cancelled.'
            );
        }


        return back()->with(
            'success',
            'Appointment cancelled successfully.'
        );
    }
}