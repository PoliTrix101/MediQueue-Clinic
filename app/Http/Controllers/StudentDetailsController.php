<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\User;
use App\Notifications\StudentAccountReady;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Asks new students for their student ID after their first Google login, and
 * older students for the emergency contacts they have not given yet.
 */
class StudentDetailsController extends Controller
{
    // The same words when a nurse made the profile, so that nobody learns here who has been to the clinic.
    private const ID_USED = 'This student ID is already used in MediQueue. Check the number, or ask the clinic nurse or the admin for help.';

    public function create(Request $request)
    {
        $student = $request->user()->student;

        if ($student && ! $student->needsContacts()) {
            return redirect()->route('user.dashboard');
        }

        return view('auth.student-details', [
            'student' => $student,
            'name' => $request->session()->get('google_name', []),
        ]);
    }

    public function store(Request $request)
    {
        if ($student = $request->user()->student) {
            if (! $student->needsContacts()) {
                return redirect()->route('user.dashboard');
            }

            $student->update($request->validate(Student::CONTACT_RULES, Student::CONTACT_MESSAGES));

            return redirect()->route('user.dashboard')->with('success', 'Your emergency contacts are saved.');
        }

        $validated = $request->validate([
            'student_id' => ['required', 'string', 'max:50', Rule::unique('students', 'student_id')->whereNotNull('user_id')],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'course' => ['nullable', 'string', 'max:100'],
            'year_level' => ['nullable', 'string', 'max:50'],
            'section' => ['nullable', 'string', 'max:50'],
        ] + Student::CONTACT_RULES, [
            'student_id.unique' => self::ID_USED,
        ] + Student::CONTACT_MESSAGES, [
            'student_id' => 'student ID',
        ]);

        // The lock stops a double click from saving two profiles.
        $newStudent = DB::transaction(function () use ($request, $validated) {
            $user = User::lockForUpdate()->findOrFail($request->user()->id);

            if ($user->student()->exists()) {
                return null;
            }

            // Until now, the account has the name that Google gave.
            if (! Student::giveTo($user, $validated, $user->name)) {
                throw ValidationException::withMessages(['student_id' => self::ID_USED]);
            }

            $user->update(['name' => "{$validated['first_name']} {$validated['last_name']}"]);

            return $user;
        });

        // The account also works when the email cannot be sent.
        try {
            $newStudent?->notify(new StudentAccountReady);
        } catch (Throwable $e) {
            report($e);
        }

        $request->session()->forget('google_name');

        return redirect()->route('user.dashboard')->with('success', 'Your student account is ready.');
    }
}
