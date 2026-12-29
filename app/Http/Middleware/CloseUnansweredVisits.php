<?php

namespace App\Http\Middleware;

use App\Models\Appointment;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CloseUnansweredVisits
{
    // The clinic's computer runs no scheduled tasks, so the first page that somebody opens on a new day does it.
    public function handle(Request $request, Closure $next): Response
    {
        Appointment::closeUnanswered();

        return $next($request);
    }
}
