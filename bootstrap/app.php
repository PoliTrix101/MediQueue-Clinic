<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            \App\Http\Middleware\EnsureAccountActive::class,
            \App\Http\Middleware\MakeBackup::class,
        ]);
        $middleware->alias([
            'role' => \App\Http\Middleware\RoleMiddleware::class,
            'password.changed' => \App\Http\Middleware\EnsurePasswordChanged::class,
            'student.details' => \App\Http\Middleware\EnsureStudentDetails::class,
            'privacy.agreed' => \App\Http\Middleware\EnsurePrivacyAgreed::class,
            'visits.close' => \App\Http\Middleware\CloseUnansweredVisits::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // The login page was open longer than the session lasts: ask again instead of showing "419 Page Expired".
        $exceptions->render(function (HttpException $e, Request $request) {
            if ($e->getStatusCode() === 419 && $request->is('login')) {
                return redirect()->route('login')
                    ->withInput($request->only('email'))
                    ->withErrors(['email' => 'This page was open for too long. Please log in again.']);
            }
        });

        // The same on every other page. Scripts get the 419 itself, because they look at the status.
        $exceptions->render(function (HttpException $e, Request $request) {
            if ($e->getStatusCode() !== 419 || $request->header('Sec-Fetch-Mode') !== 'navigate') {
                return null;
            }

            // Somebody who has logged in again, for example in another tab, gets the form back as it was.
            return $request->user()
                ? back()->withInput($request->except('_token', 'current_password', 'password', 'password_confirmation'))
                    ->with('error', 'This page was open for too long, so nothing was saved. Please check it and try again.')
                : redirect()->route('login')->withErrors(['email' => 'This page was open for too long. Please log in again.']);
        });
    })->create();