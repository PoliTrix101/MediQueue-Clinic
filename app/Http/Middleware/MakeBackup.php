<?php

namespace App\Http\Middleware;

use App\Services\Backup;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class MakeBackup
{
    public function __construct(private Backup $backup)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    // The clinic's computer runs no scheduled tasks, so a page that somebody opens does it, after the page was sent.
    // The cache lets one page at a time do this, and tries again after ten minutes when it did not work.
    public function terminate(Request $request, Response $response): void
    {
        if (! $request->user() || ! $this->backup->isOn() || ! Cache::add('backup.checked', true, now()->addMinutes(10))) {
            return;
        }

        try {
            if ($this->backup->isDue()) {
                $this->backup->make();
            }
        } catch (Throwable $e) {
            report($e);
        }
    }
}
