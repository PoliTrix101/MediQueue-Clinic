<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountActive
{
    // Somebody may still be logged in when the admin archives their account. Their next click ends that.
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->isArchived()) {
            return $next($request);
        }

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $request->expectsJson()
            ? response()->json(['message' => User::ARCHIVED_MESSAGE], 401)
            : redirect()->route('login')->withErrors(['email' => User::ARCHIVED_MESSAGE]);
    }
}
