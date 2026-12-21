<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use App\Models\Student;
use Illuminate\Database\Eloquent\Relations\HasOne;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
    'name',
    'email',
    'password',
    'role',
    'must_change_password',
];

    protected $casts = [
        'must_change_password' => 'boolean',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];
    public function dashboardRoute(): string
    {
        return match ($this->role) {
            'admin' => 'admin.dashboard',
            'nurse' => 'nurse.dashboard',
            default => 'user.dashboard',
        };
    }

    public function student(): HasOne
{
    return $this->hasOne(Student::class);
}
}

