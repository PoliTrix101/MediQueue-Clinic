<?php

namespace App\Http\Controllers\Concerns;

trait GivesTemporaryPasswords
{
    // No letters or numbers that look alike on paper, such as l and 1 or o and 0.
    private function temporaryPassword(): string
    {
        $characters = 'abcdefghjkmnpqrstuvwxyz23456789';

        return collect(range(1, 10))
            ->map(fn () => $characters[random_int(0, strlen($characters) - 1)])
            ->implode('');
    }
}
