<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;

class UserController extends Controller
{
    /*
    |--------------------------------------------------------------------------
    | USER LIST
    |--------------------------------------------------------------------------
    */

    public function index(Request $request)
    {
        $request->validate(['course' => 'nullable|string', 'year' => 'nullable|string']);

        $filtered = $request->filled('course') || $request->filled('year');

        // Only students have a course and year, so filtering leaves out everyone else.
        $users = User::query()
            ->when($filtered, fn ($query) => $query->whereHas('student', fn ($student) => $student
                ->notStaff()
                ->inClass($request->query('course'), $request->query('year'))))
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return view('admin.users.index', compact('users', 'filtered'));
    }


    /*
    |--------------------------------------------------------------------------
    | VIEW USER
    |--------------------------------------------------------------------------
    */

    public function show(User $user)
    {
        return view('admin.users.show', compact('user'));
    }
}

