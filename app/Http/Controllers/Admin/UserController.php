<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;

class UserController extends Controller
{
    // The tabs over the list. Role "user" is a student.
    private const TABS = ['user' => 'Students', 'staff' => 'Staff', 'nurse' => 'Nurses', 'admin' => 'Admins'];

    public function index(Request $request)
    {
        $request->validate(['search' => 'nullable|string|max:100', 'role' => 'nullable|string', 'course' => 'nullable|string', 'year' => 'nullable|string']);

        $role = array_key_exists($request->query('role'), self::TABS) ? $request->query('role') : null;
        $search = $request->query('search');
        $found = User::active()->search($search);
        $counts = $found->clone()->toBase()->selectRaw('role, COUNT(*) AS total')->groupBy('role')->pluck('total', 'role');

        // Only students have a course and year, so filtering leaves out everyone else.
        $byClass = $request->anyFilled(['course', 'year']);
        $users = $found
            ->with('student')
            ->when($role, fn ($query) => $query->where('role', $role))
            ->when($byClass, fn ($query) => $query->whereHas('student', fn ($student) => $student
                ->notStaff()
                ->inClass($request->query('course'), $request->query('year'))))
            ->latest()
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return view('admin.users.index', [
            'users' => $users,
            'role' => $role,
            'tabs' => self::TABS,
            'counts' => $counts,
            'inArchive' => $search ? User::archived()->search($search)->count() : 0,
        ]);
    }

    public function show(User $user)
    {
        return view('admin.users.show', compact('user'));
    }
}
