<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentController extends Controller
{
    /**
     * Display all registered students.
     */
    public function index(Request $request)
    {
        $request->validate(['course' => 'nullable|string', 'year' => 'nullable|string']);

        $students = Student::registered()
            ->notStaff()
            ->inClass($request->query('course'), $request->query('year'))
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return view('admin.students.index', [
            'students' => $students,
            'filtered' => $request->filled('course') || $request->filled('year'),
        ]);
    }

    /**
     * Display a specific student's information.
     */
    public function show(Student $student)
    {
        return view('admin.students.show', compact('student'));
    }

    // Students cannot change their own name, because it is printed on excuse letters.
    public function updateName(Request $request, Student $student)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
        ]);

        DB::transaction(function () use ($student, $validated) {
            $student->update($validated);
            $student->user?->update(['name' => $student->name]);
        });

        return redirect()->route('admin.students.show', $student)->with('success', 'The name was corrected.');
    }
}

