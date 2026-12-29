<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePrivacyAgreed
{
    // Students and staff agree to the privacy notice once, before they open their pages.
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()->privacy_agreed_at) {
            return redirect()->route('privacy.ask');
        }

        return $next($request);
    }
}
