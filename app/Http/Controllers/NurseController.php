<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use App\Http\Controllers\Concerns\ChecksAppointmentSlots;
use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\QueueTicket;
use App\Models\StorageItem;
use App\Models\Student;
use App\Services\ClinicSchedule;
use App\Services\SmsSender;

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
            ->whereDate('appointment_date', $today)
            ->count();

        // Only the nurse knows if these students came.
        $leftOpen = DB::table('appointments')
            ->whereIn('status', ['approved', 'in_consultation'])
            ->whereDate('appointment_date', '<', $today)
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
                'leftOpen',
                'completed'
            ) + [
                'expired' => StorageItem::expired()->count(),
                'expiring' => StorageItem::expiring()->count(),
                'low' => StorageItem::low()->count(),
                'schedule' => app(ClinicSchedule::class)->problems(),
            ]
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
    public function consultation(Request $request, $id)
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
                'students.user_id',
                'students.student_id as student_number',
                'students.first_name',
                'students.last_name',
                'students.position',
                'students.course',
                'students.year_level',
                'students.section',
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

        if ($appointment->status === 'no_show') {
            return redirect()
                ->route('nurse.appointments')
                ->with('error', 'The student did not come to this appointment.');
        }

        if ($appointment->status === 'pending') {
            return redirect()
                ->route('nurse.appointments')
                ->with('error', 'Approve this appointment before starting the consultation.');
        }

        if ($appointment->status !== 'completed' && $this->isLaterDay($appointment)) {
            return $this->tooEarly();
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

        $givenItems = $clinicRecord?->givenItems ?? collect();
        $given = $givenItems->whereNotNull('storage_item_id')->pluck('quantity', 'storage_item_id')->all();
        $taken = $given;

        // Notes that were typed before, such as until an emergency. They stay saved until the visit is completed.
        if (! $clinicRecord && $draft = json_decode((string) $appointment->draft, true)) {
            $clinicRecord = new ClinicRecord(Arr::except($draft, 'given'));
            $given = $draft['given'] ?? [];
        }

        // The form came back with a mistake to correct.
        if ($request->session()->hasOldInput()) {
            $given = (array) old('given', []);
        }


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

            Appointment::find($id)->notifyStudent('called');
        }

        // The nurse is back after an emergency.
        $isBack = $appointment->status === 'in_consultation'
            && Appointment::whereKey($id)->whereNotNull('held_at')->update(['held_at' => null]) > 0;

        if ($isBack) {
            Appointment::find($id)->notifyStudent('resumed');
        }


        // A new visit starts when the student was called in, or walked in. The nurse can change it.
        $calledAt = $appointment->walk_in
            ? $appointment->appointment_time
            : QueueTicket::where('appointment_id', $id)->value('called_at');
        $timeIn = match (true) {
            filled($clinicRecord?->time_in) => substr($clinicRecord->time_in, 0, 5),
            (bool) $clinicRecord?->exists => null,
            default => Carbon::parse($calledAt ?? now())->format('H:i'),
        };

        return view(
            'nurse.consultation-form',
            compact(
                'appointment',
                'clinicRecord',
                'timeIn',
                'isBack',
                'given', // storage item id => how many are written in the form
                'taken' // the same, for what a finished visit has already taken out of storage
            ) + [
                'student' => Student::find($appointment->actual_student_id),
                'removed' => $givenItems->whereNull('storage_item_id'),
                'storage' => StorageItem::givable()
                    ->orWhereIn('id', array_keys($given + $taken))
                    ->orderBy('type')->orderBy('name')->orderBy('strength')->orderBy('expires_on')->orderBy('id')
                    ->get(),
            ]
        );
    }


    /*
    |--------------------------------------------------------------------------
    | EMERGENCY DURING A CONSULTATION
    |--------------------------------------------------------------------------
    |
    | Puts the open visit on hold and goes to the walk-in form. The notes are kept
    | as they are, without any checks, because nobody has time for that now.
    | Opening the visit again takes it off hold, see consultation().
    |
    */
    public function holdConsultation(Request $request, $id)
    {
        $held = DB::transaction(function () use ($request, $id) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);

            if ($appointment->status !== 'in_consultation') {
                return null;
            }

            $wasOnHold = $appointment->isOnHold();

            $this->keepNotes($request, $appointment, ['held_at' => $appointment->held_at ?? now()]);

            // A double click is one emergency.
            if (! $wasOnHold) {
                $appointment->notifyStudent('held');
            }

            return $appointment;
        });

        return redirect()->route('nurse.walk-in.create')->with(...$held
            ? ['success', "{$held->student->name} is on hold and your notes are saved. Now find the person with the emergency."]
            : ['error', 'That visit was not open any more, so it was not put on hold.']);
    }

    /*
    | The visit form sends its notes here while the nurse types, so that nothing is lost when the page is left
    | or the login ends. It also asks here if the login still works before it is sent, see mediqueue.js.
    */
    public function saveDraft(Request $request, $id)
    {
        $status = DB::transaction(function () use ($request, $id) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);

            if ($appointment->status === 'in_consultation') {
                $this->keepNotes($request, $appointment);
            }

            return $appointment->status;
        });

        // The notes of a finished visit are only changed with its button, which keeps the old version.
        return response()->json(
            ['saved' => $status === 'in_consultation', 'token' => csrf_token()],
            in_array($status, ['in_consultation', 'completed'], true) ? 200 : 409
        );
    }

    // Keeps the notes as they are, without checks, until the visit is completed.
    private function keepNotes(Request $request, Appointment $appointment, array $values = []): void
    {
        $appointment->update($values + [
            'draft' => array_filter($this->typedNotes($request), fn ($value, $field) => isset(ClinicRecord::CHECKS[$field])
                ? is_array($value)
                : is_scalar($value), ARRAY_FILTER_USE_BOTH)
                + array_filter(['given' => array_filter((array) $request->input('given'), 'is_scalar')]),
        ]);
        $this->saveHealth($request, $appointment->student_id);
    }

    // The allergies and health conditions in the visit form belong to the person, not to this one visit.
    private function saveHealth(Request $request, ?int $studentId): void
    {
        // Without a message about it, because an emergency does not wait for a box with too much text.
        $typed = Validator::make($request->only(array_keys(Student::HEALTH)), Student::healthRules(false))->valid();

        Student::find($studentId)?->update(Student::changedHealth($typed, $request->input('health_shown')));
    }

    // What is in the visit form, by the column it belongs to. Browsers leave out a group
    // with no box ticked, so every field is read by name to clear it.
    private function typedNotes(Request $request): array
    {
        $typed = [
            'visit_type' => $request->input('visit_type') === 'injury' ? 'injury' : 'illness',
            'assessment' => $request->input('diagnosis'),
        ];

        foreach (['time_in', 'time_out', 'symptoms', 'treatment', 'notes', 'pulse_rate', 'respiration_rate', ...ClinicRecord::ONLY['illness'], ...ClinicRecord::ONLY['injury']] as $field) {
            $typed[$field] = $request->input($field);
        }

        return $typed;
    }


    private function isLaterDay(object $appointment): bool
    {
        return Carbon::parse($appointment->appointment_date)->isAfter(today());
    }

    private function tooEarly()
    {
        return redirect()
            ->route('nurse.appointments')
            ->with('error', 'This visit is on a later day. Reschedule it to today if the student is already here.');
    }


    /*
    |--------------------------------------------------------------------------
    | COMPLETE CONSULTATION
    |--------------------------------------------------------------------------
    |
    | Saving a finished visit again corrects its record. The nurse who saw the
    | student stays on it, and the old values are kept as a change.
    |
    */
    public function completeConsultation(
        Request $request,
        $id
    ) {
        $rules = [
            'visit_type' => ['nullable', Rule::in(array_keys(ClinicRecord::NOTES))],
            'time_in' => ['nullable', 'date_format:H:i'],
            'time_out' => ['nullable', 'date_format:H:i', ...($request->filled('time_in') ? ['after_or_equal:time_in'] : [])],
            'symptoms' => 'required|string',
            'diagnosis' => 'nullable|string',
            'treatment' => 'required|string',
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
            'given' => 'nullable|array',
            'given.*' => 'required|integer|between:1,1000',
        ] + Student::healthRules(false);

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

        $labels = ClinicRecord::NOTES[$type];

        $request->validate($rules, [
            'symptoms.required' => "Fill in \"{$labels['symptoms']}\" before you save.",
            'treatment.required' => "Fill in \"{$labels['treatment']}\" before you save.",
            'time_out.after_or_equal' => 'Time out cannot be earlier than time in.',
            'blood_pressure.regex' => 'Write the blood pressure like 120/80.',
            'given.*' => 'Write how many you gave, as a number from 1 to 1,000. If you gave none, take it off the list.',
        ]);

        // Save the record and the new status together, or not at all.
        $saved = DB::transaction(function () use ($request, $id) {

            $appointment = DB::table('appointments')
                ->where('id', $id)
                ->lockForUpdate()
                ->first();

            if (!$appointment) {
                abort(404);
            }

            if (in_array($appointment->status, ['pending', 'cancelled', 'no_show'])) {
                return 'not approved';
            }

            if ($appointment->status !== 'completed' && $this->isLaterDay($appointment)) {
                return 'too early';
            }

            $values = [
                ...$this->typedNotes($request),
                'student_id' => $appointment->student_id,
                'visit_date' => $appointment->appointment_date,
                'chief_complaint' => Str::limit((string) $appointment->reason, 250) ?: null,
            ];

            $given = array_map('intval', $request->input('given') ?? []);

            if ($record = ClinicRecord::firstWhere('appointment_id', $appointment->id)) {
                $record->correct($values, $given, auth()->id());
            } else {
                ClinicRecord::create($values + ['appointment_id' => $appointment->id, 'nurse_id' => auth()->id()])->takeFromStorage($given);
            }

            $this->saveHealth($request, $appointment->student_id);

            DB::table('appointments')
                ->where('id', $id)
                ->update([
                    'status' => 'completed',
                    'held_at' => null,
                    'draft' => null, // it is in the record now
                    'updated_at' => now(),
                ]);

            QueueTicket::where('appointment_id', $id)
                ->whereNull('completed_at')
                ->update(['status' => 'completed', 'completed_at' => now()]);

            // Correcting the record of a finished visit is not news.
            if ($appointment->status !== 'completed') {
                Appointment::find($id)->notifyStudent('completed');
            }

            return 'saved';
        });

        if ($saved === 'too early') {
            return $this->tooEarly();
        }

        if ($saved !== 'saved') {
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
    | Approving gives the student a queue number. It follows the appointment
    | time and not the order of approval, see Appointment::queueNumber.
    |
    */

    public function approveAppointment($id)
    {
        $result = DB::transaction(function () use ($id) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);

            if ($appointment->status !== 'pending') {
                return 'Only pending appointments can be approved.';
            }

            if ($appointment->hasEnded()) {
                return 'The time of this appointment has passed. Reschedule or cancel it instead.';
            }

            if (app(ClinicSchedule::class)->isWithoutNurse($appointment->appointment_date)) {
                return 'No nurse is in on that day. Reschedule or cancel this appointment instead.';
            }

            $appointment->update(['status' => 'approved']);

            $ticket = QueueTicket::create([
                'appointment_id' => $appointment->id,
                'queue_number' => $appointment->queueNumber(),
                'status' => 'waiting',
            ]);

            $appointment->notifyStudent('approved');

            return $ticket->queue_number;
        });

        if (is_string($result)) {
            return back()->with('error', $result);
        }

        return back()->with(
            'success',
            "Appointment approved. The student's queue number is {$result}."
        );
    }



    /*
    |--------------------------------------------------------------------------
    | RESCHEDULE APPOINTMENT
    |--------------------------------------------------------------------------
    |
    | For when the nurse cannot see the student at the booked time. A pending
    | request stays pending. Any other visit goes back to approved and waits in
    | the queue, with the number of its new time.
    |
    */

    public function editSchedule(SmsSender $sms, $id)
    {
        $appointment = Appointment::with('student', 'queueTicket')->findOrFail($id);

        if ($appointment->walk_in || ! in_array($appointment->status, Appointment::ACTIVE, true)) {
            return $this->cannotReschedule();
        }

        if ($why = $this->hasOtherVisit($appointment)) {
            return $this->cannotReschedule($why);
        }

        return view('nurse.reschedule', [
            'appointment' => $appointment,
            'availability' => $this->nurseAvailability(),
            'closed' => app(ClinicSchedule::class)->closed(),
            'booked' => $this->bookedTimes(),
            'canText' => SmsSender::mobile($appointment->student?->contact_number) !== null,
            'smsTestMode' => $sms->isTestMode(),
        ]);
    }

    public function rescheduleAppointment(Request $request, SmsSender $sms, $id)
    {
        $studentId = Appointment::findOrFail($id)->student_id;

        $validated = $request->validate([
            ...$this->slotRules(),
            'reschedule_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $date = $validated['appointment_date'];

        $move = fn () => DB::transaction(function () use ($id, $date, $validated) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);

            if ($appointment->walk_in || ! in_array($appointment->status, Appointment::ACTIVE, true)) {
                return null;
            }

            if ($why = $this->hasOtherVisit($appointment)) {
                return $why;
            }

            $ticket = $appointment->queueTicket;
            $oldDate = $appointment->appointment_date->toDateString();


            $appointment->update([
                'appointment_date' => $date,
                'appointment_time' => $validated['appointment_time'],
                'status' => $appointment->status === 'pending' ? 'pending' : 'approved',
                'rescheduled_from' => $oldDate . ' ' . $appointment->appointment_time,
                'reschedule_reason' => $validated['reschedule_reason'] ?? null,
                'held_at' => null,
                // The emergency took too long. The notes are still useful then, but not the times of today.
                'draft' => $appointment->draft ? Arr::except($appointment->draft, ['time_in', 'time_out']) : null,
            ]);

            if ($appointment->status !== 'pending') {
                $ticket = QueueTicket::updateOrCreate(['appointment_id' => $appointment->id], [
                    'queue_number' => $appointment->queueNumber(),
                    'status' => 'waiting',
                    'called_at' => null,
                ]);
            }

            $appointment->notifyStudent('moved');

            return $appointment->setRelation('queueTicket', $ticket);
        });

        // The same lock as for booking, so that the student cannot book another visit at this moment.
        $moved = Cache::lock('student-booking:' . $studentId, 10)->block(
            5,
            fn () => $this->takeSlot($date, $validated['appointment_time'], $move)
        );

        if (! $moved instanceof Appointment) {
            return $this->cannotReschedule($moved);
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

    private function cannotReschedule(?string $why = null)
    {
        return redirect()
            ->route('nurse.appointments')
            ->with('error', $why ?? 'Walk-ins and finished or cancelled appointments cannot be rescheduled.');
    }

    // A student who missed a visit can book again. Moving the missed one would then give them two.
    private function hasOtherVisit(Appointment $appointment): ?string
    {
        $other = $appointment->student ? $this->openVisit($appointment->student, $appointment->id) : null;

        return $other ? "{$appointment->student->name} already has another visit on {$other->startsAt()->format('l, F j \a\t g:i A')},"
            . ' so this one was not moved. Cancel one of the two, or mark the missed one as a no-show.' : null;
    }


    /*
    |--------------------------------------------------------------------------
    | CANCEL APPOINTMENT
    |--------------------------------------------------------------------------
    */
    public function cancelAppointment(Request $request, $id)
    {
        $validated = $request->validate(['cancel_reason' => ['nullable', 'string', 'max:255']]);

        $closed = $this->closeVisit($id, fn ($appointment) => in_array($appointment->status, Appointment::ACTIVE, true), [
            'status' => 'cancelled',
            'cancelled_by' => auth()->id(),
            'cancel_reason' => $validated['cancel_reason'] ?? null,
        ]);

        $done = Appointment::find($id)?->walk_in
            ? 'Walk-in cancelled.'
            : 'Appointment cancelled. The student will see it on the dashboard.';

        return redirect()
            ->route('nurse.appointments')
            ->with(...$closed
                ? ['success', $done]
                : ['error', 'Finished or cancelled appointments cannot be cancelled.']);
    }


    /*
    |--------------------------------------------------------------------------
    | NO-SHOW
    |--------------------------------------------------------------------------
    |
    | For a student who did not come. It closes the visit without a clinic
    | record, so old visits do not stay in the consultation list.
    |
    */
    public function markNoShow($id)
    {
        $closed = $this->closeVisit($id, fn ($appointment) => $appointment->canBeNoShow(), ['status' => 'no_show']);

        return back()->with(...$closed
            ? ['success', 'Marked as a no-show. The student can book again.']
            : ['error', 'Only an approved appointment whose time has come can be a no-show.']);
    }

    private function closeVisit($id, callable $allowed, array $values): bool
    {
        return DB::transaction(function () use ($id, $allowed, $values) {
            $appointment = Appointment::lockForUpdate()->findOrFail($id);

            if (! $allowed($appointment)) {
                return false;
            }

            $appointment->update($values + ['held_at' => null, 'draft' => null]);

            // Either way, nobody waits with this queue number any more.
            $appointment->queueTicket()->update(['status' => 'cancelled']);

            // A walk-in is only cancelled when the nurse made a mistake, so it is no news for the student.
            if (! $appointment->walk_in) {
                $appointment->notifyStudent($values['status']);
            }

            return true;
        });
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

