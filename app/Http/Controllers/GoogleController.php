<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

class GoogleController extends Controller
{
    public function redirect()
    {
        if (! config('services.google.client_id') || ! config('services.google.client_secret')) {
            return $this->fail('Google login is not set up yet. Please use your email and password.');
        }

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request)
    {
        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (Throwable $e) {
            report($e);

            return $this->fail('Google login failed. Please try again.');
        }

        // Only trust addresses that Google itself has verified.
        $verified = filter_var(
            $googleUser->getRaw()['email_verified'] ?? false,
            FILTER_VALIDATE_BOOLEAN
        );

        $user = $verified && $googleUser->getEmail()
            ? User::where('email', $googleUser->getEmail())->first()
            : null;

        // Accounts are never created here: only existing users may log in.
        if (! $user) {
            return $this->fail('No MediQueue account uses this Google email.');
        }

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route($user->dashboardRoute());
    }

    private function fail(string $message)
    {
        return redirect()->route('login')->withErrors(['email' => $message]);
    }
}
