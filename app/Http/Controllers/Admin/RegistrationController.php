<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Accounts for janitors and admin staff, who have no LLCC account.
 */
class RegistrationController extends Controller
{
    public const POSITIONS = ['Admin Staff', 'Janitor', 'Other Staff'];

    private const ID_USED = 'This staff ID is already used in MediQueue. Check the number, or ask the clinic nurse for help.';

    public function create()
    {
        $staff = Student::registered()->staff()->with('user')->latest()->paginate(15);

        return view('admin.registration', ['staff' => $staff, 'positions' => self::POSITIONS]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'position' => ['required', Rule::in(self::POSITIONS)],
            'student_id' => ['required', 'string', 'max:50', Rule::unique('students', 'student_id')->whereNotNull('user_id')],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'contact_number' => ['nullable', 'string', 'max:30'],
            'id_checked' => ['accepted'],
        ], [
            'student_id.unique' => self::ID_USED,
            'id_checked.accepted' => 'Check a valid ID before you create the account.',
        ], [
            'student_id' => 'staff ID',
        ]);

        $password = $this->temporaryPassword();

        $user = DB::transaction(function () use ($validated, $password) {
            $user = User::create([
                'name' => "{$validated['first_name']} {$validated['last_name']}",
                'email' => $validated['email'],
                'password' => Hash::make($password),
                'role' => 'staff',
                'must_change_password' => true,
            ]);

            // The admin has just checked this name on a valid ID.
            if (! Student::giveTo($user, collect($validated)->except('email', 'id_checked')->all(), $user->name)) {
                throw ValidationException::withMessages(['student_id' => self::ID_USED]);
            }

            return $user;
        });

        return redirect()
            ->route('admin.registration.create')
            ->with('success', "Account created for {$user->name}.")
            ->with('temporary_password', ['email' => $user->email, 'password' => $password]);
    }

    /**
     * For staff and nurses who lost their password. The old one stops working.
     * Students log in with Google only, so they never get one.
     */
    public function resetPassword(User $user)
    {
        abort_unless(in_array($user->role, ['staff', 'nurse'], true), 404);

        $password = $this->temporaryPassword();

        $user->update(['password' => Hash::make($password), 'must_change_password' => true]);

        return redirect()
            ->route($user->role === 'nurse' ? 'admin.nurses.show' : 'admin.users.show', $user)
            ->with('success', "New temporary password created for {$user->name}.")
            ->with('temporary_password', ['email' => $user->email, 'password' => $password]);
    }

    // No letters or numbers that look alike on paper, such as l and 1 or o and 0.
    private function temporaryPassword(): string
    {
        $characters = 'abcdefghjkmnpqrstuvwxyz23456789';

        return collect(range(1, 10))
            ->map(fn () => $characters[random_int(0, strlen($characters) - 1)])
            ->implode('');
    }
}
