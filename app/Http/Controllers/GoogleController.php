<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

class GoogleController extends Controller
{
    public function redirect(Request $request)
    {
        // Who comes from the door of the maze goes back there after the login.
        $request->session()->put('login_for_maze', $request->query('to') === 'maze');

        if (! config('services.google.client_id') || ! config('services.google.client_secret')) {
            return $this->fail('Google login is not set up yet. Use a MediQueue password, or ask the admin for help.');
        }

        // Always show the account list, so students can pick their school account.
        return Socialite::driver('google')->with(['prompt' => 'select_account'])->redirect();
    }

    public function callback(Request $request)
    {
        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (Throwable $e) {
            report($e);

            return $this->fail('Google login failed. Please try again.');
        }

        $google = $googleUser->getRaw();
        $email = Str::lower((string) $googleUser->getEmail());

        // Only trust addresses that Google itself has verified.
        if (! $email || ! filter_var($google['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            return $this->fail('Google has not verified this email address.');
        }

        $user = User::whereRaw('lower(email) = ?', [$email])->first();

        // Only school accounts get a new account here, and always as a student.
        if (! $user && $this->isSchoolAccount($email, $google)) {
            $user = $this->createStudentUser($email, $googleUser->getName());

            // Fills in the names on the page that asks for the student ID.
            $request->session()->put('google_name', [
                'first_name' => $google['given_name'] ?? null,
                'last_name' => $google['family_name'] ?? null,
            ]);
        }

        if (! $user) {
            return $this->fail('No MediQueue account uses this Google email. Students must choose their @'
                . config('services.google.student_domain') . ' account.');
        }

        if ($user->isArchived()) {
            return $this->fail(User::ARCHIVED_MESSAGE);
        }

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route($request->session()->pull('login_for_maze') ? 'maze' : $user->dashboardRoute());
    }

    // "hd" is only sent for accounts that an organization manages. Without it,
    // a personal Google account that once used a school address would pass.
    private function isSchoolAccount(string $email, array $google): bool
    {
        $domain = Str::lower((string) config('services.google.student_domain'));

        return $domain !== '' && ! empty($google['hd']) && Str::afterLast($email, '@') === $domain;
    }

    private function createStudentUser(string $email, ?string $name): User
    {
        // Nobody knows this password: these students log in with Google.
        $user = User::createOrFirst(['email' => $email], [
            'name' => $name ?: Str::before($email, '@'),
            'password' => Hash::make(Str::random(40)),
            'role' => 'user',
        ]);

        if ($user->wasRecentlyCreated) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        return $user;
    }

    private function fail(string $message)
    {
        return redirect()->route(session()->pull('login_for_maze') ? 'maze' : 'login')->withErrors(['email' => $message]);
    }
}
