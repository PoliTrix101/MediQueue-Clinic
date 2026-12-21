<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStudentDetails
{
    // A new student account only opens the page that asks for the student ID.
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user->role === 'user' && ! $user->student) {
            return redirect()->route('student.details.create');
        }

        return $next($request);
    }
}
