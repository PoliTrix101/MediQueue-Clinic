<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $password = config('app.admin_password');

        if (! $password) {
            throw new RuntimeException('Set ADMIN_PASSWORD in .env before running AdminSeeder.');
        }

        User::updateOrCreate(
            [
                'email' => 'admin@llcc.edu.ph',
            ],
            [
                'name' => 'System Administrator',
                'password' => Hash::make($password),
                'role' => 'admin',
                'email_verified_at' => now(),
            ]
        );
    }
}
