<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Concerns\GivesTemporaryPasswords;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class NurseController extends Controller
{
    use GivesTemporaryPasswords;

    /**
     * Display all registered nurses.
     */
    public function index()
    {
        $nurses = User::active()->where('role', 'nurse')
            ->latest()
            ->paginate(15);

        return view('admin.nurses.index', compact('nurses'));
    }

    public function create()
    {
        return view('admin.nurses.create', ['positions' => User::NURSE_POSITIONS]);
    }

    /**
     * A nurse can read medical records, so only an admin who checked an ID makes the account.
     */
    public function store(Request $request)
    {
        // Google login looks for the email in small letters.
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'nurse_position' => ['required', Rule::in(User::NURSE_POSITIONS)],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'id_checked' => ['accepted'],
        ], [
            'email.unique' => User::emailUsedMessage($request->input('email'), 'This email already has a MediQueue account. Use another email of the nurse.'),
            'id_checked.accepted' => 'Check a valid ID before you create the account.',
        ], [
            'nurse_position' => 'position',
        ]);

        $password = $this->temporaryPassword();

        $nurse = new User([
            'name' => "{$validated['first_name']} {$validated['last_name']}",
            'email' => $validated['email'],
            'password' => Hash::make($password),
            'role' => 'nurse',
            'must_change_password' => true,
        ]);
        // Students see who is in the clinic. A new nurse is out until they say so themselves.
        $nurse->forceFill(['nurse_position' => $validated['nurse_position'], 'nurse_status' => 'out'])->save();

        return redirect()
            ->route('admin.nurses.show', $nurse)
            ->with('success', "Nurse account created for {$nurse->name}.")
            ->with('temporary_password', ['email' => $nurse->email, 'password' => $password]);
    }

    /**
     * Display a specific nurse's system account information.
     */
    public function show(User $nurse)
    {
        // Make sure the selected account is actually a nurse.
        abort_unless($nurse->role === 'nurse', 404);

        return view('admin.nurses.show', compact('nurse'));
    }
}
