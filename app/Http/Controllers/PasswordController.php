<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

class PasswordController extends Controller
{
    public function edit(Request $request)
    {
        return view('auth.change-password', ['temporary' => $request->user()->must_change_password]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', 'confirmed', 'different:current_password', Password::min(8)],
        ], [
            'current_password.current_password' => 'This password is not correct.',
            'password.confirmed' => 'The two new passwords are not the same.',
            'password.different' => 'Choose a password that is different from the old one.',
        ], [
            'password' => 'new password',
        ]);

        $user = $request->user();

        $user->update([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ]);

        $request->session()->regenerate();

        return redirect()->route($user->dashboardRoute())
            ->with('success', 'Your new password is saved. Use it the next time you log in.');
    }
}
