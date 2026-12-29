<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    // Students must have these before they can open their pages.
    protected const CONTACTS = [
        'emergency_name' => 'Rosa Cruz',
        'emergency_relationship' => 'Aunt',
        'emergency_contact' => '09171234567',
        'guardian_name' => 'Pedro Cruz',
        'guardian_contact' => '09181234567',
        'allergies' => 'None',
        'health_conditions' => 'None',
    ];
}
