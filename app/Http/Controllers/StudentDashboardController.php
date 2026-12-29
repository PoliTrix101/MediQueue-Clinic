<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ChecksAppointmentSlots;
use App\Http\Controllers\Concerns\FindsNextVisit;
use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\QueueTicket;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class StudentDashboardController extends Controller
{
    use ChecksAppointmentSlots;
    use FindsNextVisit;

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
        | This counts every visit that the logged-in student booked.
        |
        */

        $appointments = Appointment::booked()->where(
            'student_id',
            $student->id
        )->count();


        /*
        |--------------------------------------------------------------------------
        | Get Nearest Upcoming Appointment And Its Queue Details
        |--------------------------------------------------------------------------
        */

        [
            'appointment' => $appointment,
            'queue' => $queue,
            'currentQueue' => $currentQueue,
            'peopleAhead' => $peopleAhead,
            'runningLate' => $runningLate,
        ] = $this->nextVisit($student);

        // Tell the student when the nurse cancelled an upcoming visit, until they book another.
        $cancelledVisit = $appointment ? null : Appointment::booked()
            ->where('student_id', $student->id)
            ->where('status', 'cancelled')
            ->whereNotNull('cancelled_by')
            ->where('cancelled_by', '!=', auth()->id())
            ->whereDate('appointment_date', '>=', today())
            ->latest('updated_at')
            ->first();

        $nurseOut = $this->noNurseFor($appointment);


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
            ->whereNull('archived_at')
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
            ->whereNull('users.archived_at')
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
                'runningLate',
                'nurseOut',
                'cancelledVisit',
                'nurses',
                'schedules'
            )
        );
    }


    // Every nurse of that day is out, for example after the visit was booked.
    private function noNurseFor(?Appointment $appointment): bool
    {
        return $appointment
            && $appointment->status !== 'in_consultation'
            && $this->nurseAvailability()->get($appointment->appointment_date->toDateString())?->isEmpty();
    }


    /*
    |--------------------------------------------------------------------------
    | My Appointments
    |--------------------------------------------------------------------------
    */

    public function appointments()
    {
        $student = $this->getStudent();

        // The next visit is on the ticket, and all others are in the list below it.
        $next = $this->nextVisit($student);

        $visits = Appointment::with('service')
            ->where('student_id', $student->id)
            ->when($next['appointment'], fn ($query, $visit) => $query->whereKeyNot($visit->id))
            // A cancelled walk-in is a mistake of the nurse, such as the wrong person.
            ->whereNot(fn ($query) => $query->where('walk_in', true)->where('status', 'cancelled'))
            ->orderByDesc('appointment_date')
            ->orderByDesc('appointment_time')
            ->get();

        return view('student.appointments', $next + [
            'visits' => $visits,
            'nurseOut' => $this->noNurseFor($next['appointment']),
            'canBook' => ! $this->openVisit($student),
            'getsLetter' => ! $student->position,
        ]);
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
        $booked = $this->bookedTimes();
        $openVisit = $this->openVisit($student);

        return view(
            'student.book-appointment',
            compact('student', 'availability', 'booked', 'openVisit')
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

            ...$this->slotRules(),

            'reason' => [
                'nullable',
                'string',
                'max:1000',
            ],

        ]);


        $save = function () use ($student, $validated) {
            if ($this->openVisit($student)) {
                throw ValidationException::withMessages([
                    'appointment_date' => 'You already have an open visit. You can book again after it is finished or cancelled.',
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

            ])->notifyNurses('requested');
        };

        // The lock stops one student booking two different times at the same moment.
        Cache::lock('student-booking:' . $student->id, 10)->block(
            5,
            fn () => $this->takeSlot($validated['appointment_date'], $validated['appointment_time'], $save)
        );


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


        // Newest visit first. A record can be written later than the visit, so its own date does not tell the order.
        $records = ClinicRecord::with(['appointment.service', 'givenItems'])
            ->where('student_id', $student->id)
            ->latest('id')
            ->get()
            ->sortByDesc(fn ($record) => $record->startedAt() ?? $record->visit_date);

        return view(
            'student.history',
            compact('student', 'records')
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


        // Excuse letters print the name of the student, so only the admin can correct it.
        $names = $student->position ? array_fill_keys(['first_name', 'last_name'], ['required', 'string', 'max:100']) : [];

        $validated = $request->validate($names + [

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

            'section' => [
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

        ] + ($student->position ? [] : Student::CONTACT_RULES) + Student::healthRules(! $student->position), Student::CONTACT_MESSAGES + Student::HEALTH_MESSAGES);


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
            Student::changedHealth($validated, $request->input('health_shown'))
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
        | A pending visit, or an approved one before its time
        */

        $cancelled = DB::transaction(function () use ($appointment) {
            $appointment = Appointment::lockForUpdate()->findOrFail($appointment->id);

            if (! $appointment->studentCanCancel()) {
                return false;
            }

            $appointment->update(['status' => 'cancelled', 'cancelled_by' => auth()->id()]);
            $appointment->queueTicket()->update(['status' => 'cancelled']);
            $appointment->notifyNurses('withdrawn');

            return true;
        });

        if (! $cancelled) {
            return back()->with(
                'error',
                'This visit can no longer be cancelled here. Please tell the clinic nurse.'
            );
        }


        return back()->with(
            'success',
            'Appointment cancelled successfully.'
        );
    }
}