<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\ClinicAi;
use Illuminate\Http\Request;

class PrivacyController extends Controller
{
    /** The notice itself. Everybody can read it, also before logging in. */
    public function show(ClinicAi $ai)
    {
        return view('privacy', ['usesAi' => $ai->isOn()]);
    }

    /** Asks accounts from before the notice, and new staff. New students are asked with their details. */
    public function ask(Request $request)
    {
        return $request->user()->privacy_agreed_at
            ? redirect()->route('user.dashboard')
            : view('auth.privacy-agree');
    }

    public function agree(Request $request)
    {
        $request->validate(User::PRIVACY_RULES, User::PRIVACY_MESSAGES);
        $request->user()->agreeToPrivacy();

        return redirect()->route('user.dashboard')->with('success', 'Thank you. Your answer is saved.');
    }
}
