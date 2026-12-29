<?php

namespace App\Http\Controllers;

use App\Models\Student;
use Illuminate\Http\Request;

class StudentController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(array_fill_keys(['search', 'group', 'course', 'year', 'section'], 'nullable|string'));

        $search = $request->input('search');
        $group = in_array($request->input('group'), ['students', 'staff'], true) ? $request->input('group') : 'all';

        // Who is in the archive can still be found for a walk-in, and through the clinic records.
        $matches = Student::with('user')
            ->notArchived()
            ->search($search, ['position', 'course', 'year_level'])
            ->latest();

        $groups = [
            'all' => $matches,
            'students' => $matches->clone()->notStaff(),
            'staff' => $matches->clone()->staff(),
        ];
        $counts = array_map(fn ($people) => $people->count(), $groups);

        // Only students have a course, year level and section.
        $byClass = $group === 'students' && $request->anyFilled(['course', 'year', 'section']);
        if ($byClass) {
            $groups['students']->inClass($request->input('course'), $request->input('year'), $request->input('section'));
        }

        return view('nurse.students', [
            'students' => $groups[$group]->get(),
            'group' => $group,
            'counts' => $counts,
            'byClass' => $byClass,
        ]);
    }

    public function create()
    {
        return view('nurse.students-create');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'user_id' => 'required|exists:users,id',
            'student_id' => 'required|string|max:50|unique:students,student_id',
            'first_name' => 'required|string|max:100',
            'last_name' => 'required|string|max:100',
            'course' => 'nullable|string|max:100',
            'year_level' => 'nullable|string|max:50',
            'contact_number' => 'nullable|string|max:30',
            'date_of_birth' => 'nullable|date',
            'address' => 'nullable|string|max:255',
        ]);

        Student::create($validated);

        return redirect()
            ->route('nurse.students')
            ->with(
                'success',
                'Student added successfully.'
            );
    }

    public function show(Student $student)
    {
        $student->load('user');

        return view(
            'nurse.student',
            compact('student')
        );
    }

    public function edit(Student $student)
    {
        $student->load('user');

        return view(
            'nurse.students-edit',
            compact('student')
        );
    }

    public function update(
        Request $request,
        Student $student
    ) {
        $validated = $request->validate([
            'student_id' => 'required|string|max:50|unique:students,student_id,' . $student->id,
            'first_name' => 'required|string|max:100',
            'last_name' => 'required|string|max:100',
            'course' => 'nullable|string|max:100',
            'year_level' => 'nullable|string|max:50',
            'contact_number' => 'nullable|string|max:30',
            'date_of_birth' => 'nullable|date',
            'address' => 'nullable|string|max:255',
        ]);

        $student->update($validated);

        return redirect()
            ->route('nurse.students')
            ->with(
                'success',
                'Student updated successfully.'
            );
    }

    // The course, year level and section. An empty box removes what was there. Staff have none of these.
    public function updateClass(Request $request, Student $student)
    {
        abort_if($student->position !== null, 404);

        $student->update($request->validate(Student::CLASS_RULES));

        return redirect()
            ->back(fallback: route('nurse.students.show', $student))
            ->with('success', "The class of {$student->name} was saved.");
    }

    // An empty box means that nobody has asked yet.
    public function updateHealth(Request $request, Student $student)
    {
        $student->update(Student::changedHealth($request->validate(Student::healthRules(false)), $request->input('health_shown')));

        return redirect()
            ->route('nurse.students.show', $student)
            ->with('success', "The health information of {$student->name} was saved.");
    }

    public function destroy(Student $student)
    {
        $student->delete();

        return redirect()
            ->route('nurse.students')
            ->with(
                'success',
                'Student deleted successfully.'
            );
    }
}