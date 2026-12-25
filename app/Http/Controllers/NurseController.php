<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use App\Http\Controllers\Concerns\ChecksAppointmentSlots;
use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\QueueTicket;
use App\Services\SmsSender;
use Illuminate\Support\Facades\Cache;

class NurseController extends Controller
{
    use ChecksAppointmentSlots;

    /*
    |--------------------------------------------------------------------------
    | DASHBOARD
    |--------------------------------------------------------------------------
    */
    public function dashboard()
    {
        $today = today();

        $todayAppointments = DB::table('appointments')
            ->leftJoin(
                'students',
                'appointments.student_id',
                '=',
                'students.id'
            )
            ->leftJoin(
                'queue_tickets',
                'queue_tickets.appointment_id',
                '=',
                'appointments.id'
            )
            ->select(
                'appointments.*',
                'queue_tickets.queue_number',
                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position'
            )
            ->whereDate('appointments.appointment_date', $today)
            ->orderBy('appointments.appointment_time', 'asc')
            ->get();

        $waitingStudents = DB::table('appointments')
            ->where('status', 'pending')
            ->whereDate('appointment_date', '>=', $today)
            ->count();

        $todayAppointmentsCount = DB::table('appointments')
            ->whereDate('appointment_date', $today)
            ->count();

        $inConsultation = DB::table('appointments')
            ->where('status', 'in_consultation')
            ->count();

        $completed = DB::table('appointments')
            ->where('status', 'completed')
            ->count();

        return view(
            'nurse.dashboard',
            compact(
                'todayAppointments',
                'waitingStudents',
                'todayAppointmentsCount',
                'inConsultation',
                'completed'
            )
        );
    }


    /*
    |--------------------------------------------------------------------------
    | QUEUE
    |--------------------------------------------------------------------------
    */
    public function queue()
    {
        $appointments = DB::table('appointments')
            ->leftJoin(
                'students',
                'appointments.student_id',
                '=',
                'students.id'
            )
            ->leftJoin(
                'queue_tickets',
                'queue_tickets.appointment_id',
                '=',
                'appointments.id'
            )
            ->select(
                'appointments.*',
                'queue_tickets.queue_number',
                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position'
            )
            ->whereDate(
                'appointments.appointment_date',
                '>=',
                today()
            )
            ->orderBy(
                'appointments.appointment_date',
                'asc'
            )
            ->orderBy(
                'appointments.appointment_time',
                'asc'
            )
            ->get();

        return view(
            'nurse.queue',
            compact('appointments')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | STUDENTS
    |--------------------------------------------------------------------------
    */
    public function students(Request $request)
    {
        $query = DB::table('students');

        if ($request->filled('search')) {

            $search = $request->search;

            $query->where(function ($q) use ($search) {

                $q->where(
                    'student_id',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'first_name',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'last_name',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'course',
                    'like',
                    "%{$search}%"
                );
            });
        }

        $students = $query
            ->orderBy('last_name', 'asc')
            ->orderBy('first_name', 'asc')
            ->get();

        return view(
            'nurse.students',
            compact('students')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | APPOINTMENTS
    |--------------------------------------------------------------------------
    */
    public function appointments(Request $request)
    {
        $query = DB::table('appointments')
            ->leftJoin(
                'students',
                'appointments.student_id',
                '=',
                'students.id'
            )
            ->leftJoin(
                'queue_tickets',
                'queue_tickets.appointment_id',
                '=',
                'appointments.id'
            )
            ->select(
                'appointments.*',
                'queue_tickets.queue_number',
                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position',
                'students.course',
                'students.year_level'
            );

        if (
            $request->filled('status') &&
            $request->status !== 'all'
        ) {
            $query->where(
                'appointments.status',
                $request->status
            );
        }

        if ($request->filled('date')) {
            $query->whereDate(
                'appointments.appointment_date',
                $request->date
            );
        }

        $appointments = $query
            ->orderBy(
                'appointments.appointment_date',
                'desc'
            )
            ->orderBy(
                'appointments.appointment_time',
                'asc'
            )
            ->get();

        return view(
            'nurse.appointments',
            compact('appointments')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | CONSULTATION LIST
    |--------------------------------------------------------------------------
    */
    public function consultations()
    {
        $appointments = DB::table('appointments')
            ->leftJoin(
                'students',
                'appointments.student_id',
                '=',
                'students.id'
            )
            ->leftJoin(
                'queue_tickets',
                'queue_tickets.appointment_id',
                '=',
                'appointments.id'
            )
            ->select(
                'appointments.*',
                'queue_tickets.queue_number',
                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position',
                'students.course',
                'students.year_level',
                'students.contact_number'
            )
            ->whereIn(
                'appointments.status',
                [
                    'approved',
                    'in_consultation'
                ]
            )
            ->orderBy(
                'appointments.appointment_date',
                'asc'
            )
            ->orderBy(
                'appointments.appointment_time',
                'asc'
            )
            ->get();

        return view(
            'nurse.consultation',
            compact('appointments')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | INDIVIDUAL CONSULTATION
    |--------------------------------------------------------------------------
    */
    public function consultation($id)
    {
        $appointment = DB::table('appointments')
            ->leftJoin(
                'students',
                'appointments.student_id',
                '=',
                'students.id'
            )
            ->select(
                'appointments.*',
                'students.id as actual_student_id',
                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position',
                'students.course',
                'students.year_level',
                'students.contact_number',
                'students.date_of_birth',
                'students.address',
                'students.emergency_name',
                'students.emergency_relationship',
                'students.emergency_contact',
                'students.guardian_name',
                'students.guardian_contact'
            )
            ->where(
                'appointments.id',
                $id
            )
            ->first();

        if (!$appointment) {
            abort(404);
        }

        if ($appointment->status === 'cancelled') {
            return redirect()
                ->route('nurse.appointments')
                ->with('error', 'This appointment was cancelled.');
        }

        if ($appointment->status === 'pending') {
            return redirect()
                ->route('nurse.appointments')
                ->with('error', 'Approve this appointment before starting the consultation.');
        }


        /*
        |--------------------------------------------------------------------------
        | FIND EXISTING CLINIC RECORD
        |--------------------------------------------------------------------------
        */

        $clinicRecord = ClinicRecord::where(
            'appointment_id',
            $appointment->id
        )->first();


        /*
        |--------------------------------------------------------------------------
        | CHANGE APPROVED TO IN CONSULTATION
        |--------------------------------------------------------------------------
        */

        if ($appointment->status === 'approved') {

            DB::table('appointments')
                ->where(
                    'id',
                    $id
                )
                ->update([
                    'status' => 'in_consultation',
                    'updated_at' => now(),
                ]);

            QueueTicket::where('appointment_id', $id)
                ->update(['status' => 'in_consultation', 'called_at' => now()]);

            $appointment->status = 'in_consultation';
        }


        // A new visit starts when the student was called in. The nurse can change it.
        $calledAt = QueueTicket::where('appointment_id', $id)->value('called_at');
        $timeIn = $clinicRecord
            ? ($clinicRecord->time_in ? substr($clinicRecord->time_in, 0, 5) : null)
            : Carbon::parse($calledAt ?? now())->format('H:i');

        return view(
            'nurse.consultation-form',
            compact(
                'appointment',
                'clinicRecord',
                'timeIn'
            )
        );
    }


    /*
    |--------------------------------------------------------------------------
    | COMPLETE CONSULTATION
    |--------------------------------------------------------------------------
    */
    public function completeConsultation(
        Request $request,
        $id
    ) {
        $rules = [
            'visit_type' => ['nullable', Rule::in(array_keys(ClinicRecord::NOTES))],
            'time_in' => ['nullable', 'date_format:H:i'],
            'time_out' => ['nullable', 'date_format:H:i', ...($request->filled('time_in') ? ['after_or_equal:time_in'] : [])],
            'symptoms' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment' => 'nullable|string',
            'medicine_given' => 'nullable|string',
            'notes' => 'nullable|string',
            'pulse_rate' => 'nullable|integer|between:0,300',
            'respiration_rate' => 'nullable|integer|between:0,100',
            'temperature' => 'nullable|numeric|between:30,45',
            'blood_pressure' => ['nullable', 'regex:/^\d{2,3}\/\d{2,3}$/'],
            'spo2' => 'nullable|integer|between:0,100',
            'accompanied_by' => 'nullable|string|max:100',
            'conscious_state' => ['nullable', Rule::in(ClinicRecord::CONSCIOUS_STATES)],
            'parents_notified' => 'nullable|boolean',
        ];

        foreach (ClinicRecord::CHECKS as $field => $options) {
            $rules[$field] = 'nullable|array';
            $rules[$field . '.*'] = Rule::in($options);
        }

        // What was typed for the other kind of visit is hidden on the form, so it is neither checked nor saved.
        $type = $request->input('visit_type') === 'injury' ? 'injury' : 'illness';
        $hidden = ClinicRecord::ONLY[$type === 'injury' ? 'illness' : 'injury'];

        if ($type === 'illness' && ! in_array('Sent home', (array) $request->input('disposition'), true)) {
            $hidden[] = 'accompanied_by';
        }

        $request->merge(array_fill_keys($hidden, null));

        $request->validate($rules, [
            'time_out.after_or_equal' => 'Time out cannot be earlier than time in.',
            'blood_pressure.regex' => 'Write the blood pressure like 120/80.',
        ]);

        // Browsers leave out a group with no box ticked, so read every field by name to clear it.
        $visit = [];
        foreach (['time_in', 'time_out', 'pulse_rate', 'respiration_rate', ...ClinicRecord::ONLY['illness'], ...ClinicRecord::ONLY['injury']] as $field) {
            $visit[$field] = $request->input($field);
        }


        // Save the record and the new status together, or not at all.
        $saved = DB::transaction(function () use ($request, $id, $type, $visit) {

            $appointment = DB::table('appointments')
                ->where('id', $id)
                ->lockForUpdate()
                ->first();

            if (!$appointment) {
                abort(404);
            }

            if (in_array($appointment->status, ['pending', 'cancelled'])) {
                return false;
            }

            ClinicRecord::updateOrCreate(
                ['appointment_id' => $appointment->id],
                [
                    ...$visit,
                    'visit_type' => $type,
                    'student_id' => $appointment->student_id,
                    'visit_date' => $appointment->appointment_date,
                    'chief_complaint' => Str::limit((string) $appointment->reason, 250) ?: null,
                    'symptoms' => $request->symptoms,
                    'assessment' => $request->diagnosis,
                    'treatment' => $request->treatment,
                    'notes' => $request->notes,
                    'nurse_id' => auth()->id(),
                ]
            );

            DB::table('appointments')
                ->where('id', $id)
                ->update([
                    'status' => 'completed',
                    'updated_at' => now(),
                ]);

            QueueTicket::where('appointment_id', $id)
                ->whereNull('completed_at')
                ->update(['status' => 'completed', 'completed_at' => now()]);

            return true;
        });

        if (!$saved) {
            return redirect()
                ->route('nurse.appointments')
                ->with('error', 'Only approved appointments can be completed.');
        }


        /*
        |--------------------------------------------------------------------------
        | REDIRECT
        |--------------------------------------------------------------------------
        */

        return redirect()
            ->route('nurse.clinic.records')
            ->with(
                'success',
                'Consultation completed and clinic record saved successfully.'
            );
    }


    /*
    |--------------------------------------------------------------------------
    | APPROVE APPOINTMENT
    |--------------------------------------------------------------------------
    |
    | Approving gives the student the next queue number for that day.
    | Numbers restart at 1 every day and are never reused.
    |
    */

    public function approveAppointment($id)
    {
        $appointment = Appointment::findOrFail($id);
        $date = $appointment->appointment_date->toDateString();

        // The lock stops two approvals taking the same number at the same moment.
        $queueNumber = Cache::lock('queue-number:' . $date, 10)->block(5, function () use ($appointment, $date) {
            return DB::transaction(function () use ($appointment, $date) {
                $approved = Appointment::whereKey($appointment->id)
                    ->where('status', 'pending')
                    ->whereDate('appointment_date', $date)
                    ->whereDate('appointment_date', '>=', today())
                    ->update(['status' => 'approved']);

                if (! $approved) {
                    return null;
                }

                return QueueTicket::create([
                    'appointment_id' => $appointment->id,
                    'queue_number' => $this->nextQueueNumber($date),
                    'status' => 'waiting',
                ])->queue_number;
            });
        });

        if (! $queueNumber) {
            return back()->with(
                'error',
                'Only pending appointments for today or later can be approved.'
            );
        }

        return back()->with(
            'success',
            "Appointment approved. The student's queue number is {$queueNumber}."
        );
    }


    // Call this inside the queue-number lock for that date.
    private function nextQueueNumber(string $date): int
    {
        return 1 + QueueTicket::whereHas(
            'appointment',
            fn ($query) => $query->whereDate('appointment_date', $date)
        )->max('queue_number');
    }


    /*
    |--------------------------------------------------------------------------
    | RESCHEDULE APPOINTMENT
    |--------------------------------------------------------------------------
    |
    | For when the nurse cannot see the student at the booked time. A pending
    | request stays pending. Any other visit goes back to approved and waits in
    | the queue, with a new number when it moves to another day.
    |
    */

    public function editSchedule(SmsSender $sms, $id)
    {
        $appointment = Appointment::with('student', 'queueTicket')->findOrFail($id);

        if (! in_array($appointment->status, Appointment::ACTIVE, true)) {
            return $this->cannotReschedule();
        }

        return view('nurse.reschedule', [
            'appointment' => $appointment,
            'availability' => $this->nurseAvailability(),
            'booked' => $this->bookedTimes(),
            'canText' => SmsSender::mobile($appointment->student?->contact_number) !== null,
            'smsTestMode' => $sms->isTestMode(),
        ]);
    }

    public function rescheduleAppointment(Request $request, SmsSender $sms, $id)
    {
        Appointment::findOrFail($id);

        $validated = $request->validate([
            ...$this->slotRules(),
            'reschedule_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $date = $validated['appointment_date'];

        $moved = $this->takeSlot($date, $validated['appointment_time'], fn () => Cache::lock('queue-number:' . $date, 10)->block(5, fn () => DB::transaction(function () use ($id, $date, $validated) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);

            if (! in_array($appointment->status, Appointment::ACTIVE, true)) {
                return null;
            }

            $ticket = $appointment->queueTicket;
            $oldDate = $appointment->appointment_date->toDateString();

            if ($appointment->status !== 'pending') {
                $ticket = QueueTicket::updateOrCreate(['appointment_id' => $appointment->id], [
                    'queue_number' => $ticket && $oldDate === $date ? $ticket->queue_number : $this->nextQueueNumber($date),
                    'status' => 'waiting',
                    'called_at' => null,
                ]);
            }

            $appointment->update([
                'appointment_date' => $date,
                'appointment_time' => $validated['appointment_time'],
                'status' => $appointment->status === 'pending' ? 'pending' : 'approved',
                'rescheduled_from' => $oldDate . ' ' . $appointment->appointment_time,
                'reschedule_reason' => $validated['reschedule_reason'] ?? null,
            ]);

            return $appointment->setRelation('queueTicket', $ticket);
        })));

        if (! $moved) {
            return $this->cannotReschedule();
        }

        $message = 'Appointment moved to ' . Carbon::parse($date . ' ' . $validated['appointment_time'])->format('l, F j \a\t g:i A') . '.';

        if ($moved->queueTicket) {
            $message .= " The student's queue number is {$moved->queueTicket->queue_number}.";
        }

        $redirect = redirect()->route('nurse.appointments');

        // The visit is already moved here, so a failed text never undoes it.
        if ($request->boolean('send_sms')) {
            $result = $sms->send($moved->student?->contact_number, $this->rescheduleText($moved));

            if ($result === SmsSender::FAILED) {
                return $redirect->with('success', $message)
                    ->with('error', 'The text message was not sent. Please tell the student another way.');
            }

            $message .= match ($result) {
                SmsSender::TEST => ' SMS is in test mode, so no real text was sent.',
                SmsSender::SENT => ' A text message was sent to the student.',
                SmsSender::WAITING => ' The text message is still waiting on the clinic phone. Please check the phone.',
            };
        }

        return $redirect->with('success', $message);
    }

    // Fits in one SMS (160 characters). It leaves out the reason for the visit
    // and the nurse's message, because other people may see the phone.
    private function rescheduleText(Appointment $appointment): string
    {
        $when = Carbon::parse($appointment->appointment_date->toDateString() . ' ' . $appointment->appointment_time);

        return 'LLCC Clinic: Your appointment was moved to ' . $when->format('D, M j, g:i A') . '.'
            . ($appointment->queueTicket
                ? " Your queue number is {$appointment->queueTicket->queue_number}."
                : ' It still needs approval.');
    }

    private function cannotReschedule()
    {
        return redirect()
            ->route('nurse.appointments')
            ->with('error', 'Completed or cancelled appointments cannot be rescheduled.');
    }


    /*
    |--------------------------------------------------------------------------
    | CANCEL APPOINTMENT
    |--------------------------------------------------------------------------
    */
    public function cancelAppointment($id)
    {
        $appointment = DB::table('appointments')
            ->where(
                'id',
                $id
            )
            ->first();

        if (!$appointment) {
            abort(404);
        }

        $cancelled = DB::table('appointments')
            ->where(
                'id',
                $id
            )
            ->whereIn('status', [
                'pending',
                'approved',
                'in_consultation',
            ])
            ->update([
                'status' => 'cancelled',
                'updated_at' => now(),
            ]);

        if (!$cancelled) {
            return redirect()
                ->route('nurse.appointments')
                ->with(
                    'error',
                    'Completed or cancelled appointments cannot be cancelled.'
                );
        }

        QueueTicket::where('appointment_id', $id)
            ->update(['status' => 'cancelled']);

        return redirect()
            ->route('nurse.appointments')
            ->with(
                'success',
                'Appointment cancelled.'
            );
    }


    /*
    |--------------------------------------------------------------------------
    | CLINIC RECORDS
    |--------------------------------------------------------------------------
    */
    public function clinicRecords(Request $request)
    {
        $query = DB::table('clinic_records')
            ->leftJoin(
                'students',
                'clinic_records.student_id',
                '=',
                'students.id'
            )
            ->leftJoin(
                'users',
                'clinic_records.nurse_id',
                '=',
                'users.id'
            )
            ->select(
                'clinic_records.*',

                /*
                | The existing Blade file expects
                | appointment_date and appointment_time.
                |
                | appointment_date comes from visit_date.
                */
                'clinic_records.visit_date as appointment_date',

                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position',
                'students.course',
                'students.year_level',

                'users.name as nurse_name'
            );


        /*
        |--------------------------------------------------------------------------
        | SEARCH
        |--------------------------------------------------------------------------
        */

        if ($request->filled('search')) {

            $search = $request->search;

            $query->where(function ($q) use ($search) {

                $q->where(
                    'students.student_id',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'students.first_name',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'students.last_name',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'clinic_records.chief_complaint',
                    'like',
                    "%{$search}%"
                )
                ->orWhere(
                    'clinic_records.assessment',
                    'like',
                    "%{$search}%"
                );
            });
        }


        /*
        |--------------------------------------------------------------------------
        | GET RECORDS
        |--------------------------------------------------------------------------
        */

        $records = $query
            ->orderBy(
                'clinic_records.visit_date',
                'desc'
            )
            ->orderBy(
                'clinic_records.created_at',
                'desc'
            )
            ->get();


        return view(
            'nurse.clinic-records',
            compact('records')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | PROFILE
    |--------------------------------------------------------------------------
    */
    public function profile()
    {
        $user = auth()->user();

        return view(
            'nurse.profile',
            compact('user')
        );
    }


    /*
    |--------------------------------------------------------------------------
    | UPDATE PROFILE
    |--------------------------------------------------------------------------
    */
    public function updateProfile(Request $request)
    {
        $user = auth()->user();

        $validated = $request->validate([

            'name' =>
                'nullable|string|max:255',

            'email' =>
                'nullable|email|max:255|unique:users,email,' . $user->id,

            'profile_photo' =>
                'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',

            'nurse_status' =>
                'nullable|in:in,out',

            'nurse_position' =>
                'nullable|string|max:255',
        ]);


        /*
        |--------------------------------------------------------------------------
        | UPDATE NAME
        |--------------------------------------------------------------------------
        */

        if ($request->filled('name')) {
            $user->name =
                $validated['name'];
        }


        /*
        |--------------------------------------------------------------------------
        | UPDATE EMAIL
        |--------------------------------------------------------------------------
        */

        if ($request->filled('email')) {
            $user->email =
                $validated['email'];
        }


        /*
        |--------------------------------------------------------------------------
        | UPDATE NURSE STATUS
        |--------------------------------------------------------------------------
        */

        if ($request->has('nurse_status')) {
            $user->nurse_status =
                $validated['nurse_status'];
        }


        /*
        |--------------------------------------------------------------------------
        | UPDATE NURSE POSITION
        |--------------------------------------------------------------------------
        */

        if ($request->has('nurse_position')) {
            $user->nurse_position =
                $validated['nurse_position'];
        }


        /*
        |--------------------------------------------------------------------------
        | PROFILE PHOTO
        |--------------------------------------------------------------------------
        */

        if ($request->hasFile('profile_photo')) {

            if (
                $user->profile_photo &&
                Storage::disk('public')->exists(
                    $user->profile_photo
                )
            ) {
                Storage::disk('public')->delete(
                    $user->profile_photo
                );
            }

            $user->profile_photo =
                $request
                    ->file('profile_photo')
                    ->store(
                        'nurse-profiles',
                        'public'
                    );
        }


        /*
        |--------------------------------------------------------------------------
        | SAVE
        |--------------------------------------------------------------------------
        */

        $user->save();


        /*
        |--------------------------------------------------------------------------
        | RETURN
        |--------------------------------------------------------------------------
        */

        return redirect()
            ->route('nurse.profile')
            ->with(
                'success',
                'Profile, availability and position updated successfully.'
            );
    }


    /*
    |--------------------------------------------------------------------------
    | REMOVE PROFILE PHOTO
    |--------------------------------------------------------------------------
    */
    public function removeProfilePhoto()
    {
        $user = auth()->user();

        if (
            $user->profile_photo &&
            Storage::disk('public')->exists(
                $user->profile_photo
            )
        ) {
            Storage::disk('public')->delete(
                $user->profile_photo
            );
        }

        $user->profile_photo = null;

        $user->save();

        return redirect()
            ->route('nurse.profile')
            ->with(
                'success',
                'Profile picture removed.'
            );
    }
}

