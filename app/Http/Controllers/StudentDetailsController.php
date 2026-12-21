<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Notifications\StudentAccountReady;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Asks new students for their student ID after their first Google login.
 */
class StudentDetailsController extends Controller
{
    public function create(Request $request)
    {
        if ($request->user()->student) {
            return redirect()->route('user.dashboard');
        }

        return view('auth.student-details', ['name' => $request->session()->get('google_name', [])]);
    }

    public function store(Request $request)
    {
        if ($request->user()->student) {
            return redirect()->route('user.dashboard');
        }

        $validated = $request->validate([
            'student_id' => ['required', 'string', 'max:50', 'unique:students,student_id'],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'course' => ['nullable', 'string', 'max:100'],
            'year_level' => ['nullable', 'string', 'max:50'],
        ], [
            'student_id.unique' => 'Another account already uses this student ID. Check the number, or ask the admin for help.',
        ], [
            'student_id' => 'student ID',
        ]);

        // The lock stops a double click from saving two profiles.
        $newStudent = DB::transaction(function () use ($request, $validated) {
            $user = User::lockForUpdate()->findOrFail($request->user()->id);

            if ($user->student()->exists()) {
                return null;
            }

            $user->student()->create($validated);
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
