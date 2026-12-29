<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StudentController extends Controller
{
    /**
     * Display all registered students.
     */
    public function index(Request $request)
    {
        $request->validate(['search' => 'nullable|string|max:100', 'course' => 'nullable|string', 'year' => 'nullable|string', 'section' => 'nullable|string']);

        $list = fn (?string $year) => Student::registered()
            ->notStaff()
            ->search($request->query('search'))
            ->inClass($request->query('course'), $year, $request->query('section'));

        return view('admin.students.index', [
            'students' => $list($request->query('year'))->with('user')->latest()->latest('id')->paginate(15)->withQueryString(),
            'inArchive' => $request->filled('search') ? User::archived()->where('role', 'user')->search($request->query('search'))->count() : 0,
            'years' => Student::choicesFor('year_level'),
            // For the tabs: how many of the students that were found are in each year level.
            'counts' => $list(null)->toBase()->pluck('year_level')->countBy(fn (?string $year) => mb_strtolower(trim((string) $year))),
        ]);
    }

    /**
     * Display a specific student's information.
     */
    public function show(Student $student)
    {
        return view('admin.students.show', compact('student'));
    }

    // Students cannot change their own name and ID, because they are printed on excuse letters.
    // A wrong ID also keeps the student it belongs to from signing up.
    public function updateName(Request $request, Student $student)
    {
        $validated = $request->validate([
            'student_id' => ['sometimes', 'required', 'string', 'max:50', Rule::unique('students', 'student_id')->ignore($student)],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
        ], [
            // It does not say whose it is, because the admin may not learn here who has been to the clinic.
            'student_id.unique' => 'This student ID is already used in MediQueue. Check the number, look for it in Users and in the Archive, or ask the clinic nurse for help.',
        ], [
            'student_id' => 'student ID',
        ]);

        DB::transaction(function () use ($student, $validated) {
            $student->update($validated);
            $student->user?->update(['name' => $student->name]);
        });

        return redirect()->route('admin.students.show', $student)->with('success', 'The name and ID were saved.');
    }
}

