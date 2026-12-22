<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStudentDetails
{
    // A new student, or one without emergency contacts, only opens the page that asks for them.
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user->role === 'user' && (! $user->student || $user->student->needsContacts())) {
            return redirect()->route('student.details.create');
        }

        return $next($request);
    }
}
