<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Student;
use Illuminate\Http\Request;

class StudentController extends Controller
{
    /**
     * Display all registered students.
     */
    public function index(Request $request)
    {
        $request->validate(['course' => 'nullable|string', 'year' => 'nullable|string']);

        $students = Student::notStaff()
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
}

