<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const MAX_ATTEMPTS = 5;

    public function showLogin()
    {
        return view('auth.login');
    }

    /**
     * The login page asks for JSON, so that it can react before the page changes.
     * Without JavaScript the same form gets a normal redirect.
     */
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => 'required|string|email',
            'password' => 'required|string',
        ]);

        // Failed attempts are counted per email and IP address, for one minute.
        $key = 'login:' . Str::lower($credentials['email']) . '|' . $request->ip();

        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            $seconds = RateLimiter::availableIn($key);

            throw ValidationException::withMessages([
                'email' => "Too many login attempts. Please try again in {$seconds} seconds.",
            ]);
        }

        if (Auth::attempt($credentials, $request->boolean('remember'))) {
            RateLimiter::clear($key);
            $request->session()->regenerate();

            $dashboard = route(Auth::user()->dashboardRoute());

            return $request->expectsJson() ? response()->json(['redirect' => $dashboard]) : redirect($dashboard);
        }

        RateLimiter::hit($key);

        // MediQueue never knows the password of a school Google account.
        $isSchoolEmail = Str::endsWith(Str::lower($credentials['email']), '@' . config('services.google.student_domain'));

        throw ValidationException::withMessages([
            'email' => 'The email or MediQueue password is incorrect.'
                . ($isSchoolEmail ? ' Your school Google password does not work here. Use Continue with Google instead.' : ''),
        ]);
    }

    public function logout(Request $request)
    {
        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/login');
    }
}
