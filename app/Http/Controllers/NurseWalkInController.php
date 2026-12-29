<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Admin\RegistrationController;
use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Visits of people who came without booking, such as in an emergency. They skip the approval and the queue.
 * Somebody without an account gets a profile here, which Student::giveTo connects when they sign up.
 */
class NurseWalkInController extends Controller
{
    private const MATCHES_SHOWN = 10;

    private const NAMES = ['student_id' => 'ID number'];

    // First finds the person, then asks why they came.
    public function create(Request $request)
    {
        $request->validate(['search' => 'nullable|string|max:100', 'student' => 'nullable|integer']);

        $search = trim((string) $request->query('search'));
        $student = $request->filled('student') ? Student::findOrFail($request->query('student')) : null;
        $isNew = ! $student && $request->boolean('new');

        return view('nurse.walk-in', [
            'search' => $search,
            'student' => $student,
            'isNew' => $isNew,
            'typed' => $isNew ? $this->guess($search) : [],
            'matches' => $student || $isNew || $search === '' ? null : Student::with('user')->search($search)
                ->orderBy('last_name')
                ->orderBy('first_name')
                ->limit(self::MATCHES_SHOWN)
                ->get(),
            // The nurse can open this one instead.
            'bookedVisit' => $student ? Appointment::booked()
                ->where('student_id', $student->id)
                ->whereDate('appointment_date', today())
                ->whereIn('status', ['approved', 'in_consultation'])
                ->orderBy('appointment_time')
                ->first() : null,
        ]);
    }

    public function store(Request $request)
    {
        $isKnown = $request->filled('student');
        $this->leaveOutClassOfStaff($request);

        $validated = $request->validate([
            'visit_type' => ['required', Rule::in(array_keys(ClinicRecord::NOTES))],
            'reason' => ['nullable', 'string', 'max:255'],
        ] + ($isKnown ? ['student' => ['integer', 'exists:students,id']] + Student::CLASS_RULES : $this->personRules()), [
            'visit_type.required' => 'Choose illness or injury.',
        ], self::NAMES);

        $visit = DB::transaction(function () use ($isKnown, $validated) {
            $student = $isKnown
                ? Student::lockForUpdate()->findOrFail($validated['student'])
                : Student::create(collect($validated)->except('visit_type', 'reason')->all());

            // The form only asks a student for what is missing, so it never changes what is there.
            if ($isKnown && ! $student->position) {
                $student->update(collect($validated)
                    ->only(array_keys(Student::CLASS_RULES))
                    ->filter(fn ($value, $column) => filled($value) && blank($student->$column))
                    ->all());
            }

            // One person is with the nurse once. This also catches a double click.
            $open = Appointment::where('student_id', $student->id)
                ->where('status', 'in_consultation')
                ->whereDate('appointment_date', today())
                ->first();

            return $open ?? Appointment::create([
                'student_id' => $student->id,
                'appointment_date' => today()->toDateString(),
                'appointment_time' => now()->format('H:i:s'),
                'reason' => $validated['reason'] ?? null,
                'status' => 'in_consultation',
                'walk_in' => true,
                'visit_type' => $validated['visit_type'],
            ]);
        });

        $name = $visit->student->name;

        return redirect()->route('nurse.consultation', $visit->id)->with('success', $visit->wasRecentlyCreated
            ? "Walk-in started for {$name}."
            : "{$name} already has an open visit today, so no new one was made. This is that visit.");
    }

    // Corrects what was typed in a hurry. Who has an account is corrected by themselves or by the admin.
    public function updatePerson(Request $request, Student $student)
    {
        abort_if($student->user_id !== null, 404);
        $this->leaveOutClassOfStaff($request);

        $student->update($request->validate($this->personRules($student), [], self::NAMES));

        return redirect()->route('nurse.students.show', $student)->with('success', 'The details were corrected.');
    }

    private function personRules(?Student $student = null): array
    {
        return [
            'student_id' => ['required', 'string', 'max:50', function ($attribute, $value, $fail) use ($student) {
                $owner = Student::where('student_id', $value)->when($student, fn ($query) => $query->whereKeyNot($student->id))->first();

                if ($owner) {
                    $fail("This ID already belongs to {$owner->name}. Check the number, or search for this person.");
                }
            }],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            // Empty for students.
            'position' => ['nullable', Rule::in(RegistrationController::POSITIONS)],
            'contact_number' => ['nullable', 'string', 'max:30'],
        ] + Student::CLASS_RULES;
    }

    // The form hides the class when a position is chosen, but still sends what was typed before.
    private function leaveOutClassOfStaff(Request $request): void
    {
        if ($request->filled('position')) {
            $request->merge(array_fill_keys(array_keys(Student::CLASS_RULES), null));
        }
    }

    // What was searched for and not found does not have to be typed again.
    private function guess(string $search): array
    {
        return match (true) {
            preg_match('/\d/', $search) === 1 => ['student_id' => $search],
            str_contains($search, ' ') => ['first_name' => Str::beforeLast($search, ' '), 'last_name' => Str::afterLast($search, ' ')],
            default => ['first_name' => $search],
        };
    }
}
