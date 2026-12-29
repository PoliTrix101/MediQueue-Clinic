<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DesignTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_page_renders_with_the_shared_design(): void
    {
        $nurse = User::factory()->create(['role' => 'nurse']);
        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->create(['role' => 'user']);
        $student = Student::create(['user_id' => $user->id, 'student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);

        foreach (['pending', 'in_consultation', 'completed', 'cancelled'] as $status) {
            $appointment = Appointment::create([
                'student_id' => $student->id,
                'appointment_date' => today(),
                'appointment_time' => '14:00',
                'status' => $status,
            ]);
        }

        $record = ClinicRecord::create(['student_id' => $student->id, 'nurse_id' => $nurse->id, 'visit_date' => today()]);

        $check = fn (string $url) => $this->get($url)->assertOk()->assertSee('css/mediqueue.css', false);

        $check(route('login'));
        $check(route('design-system'));

        $this->actingAs($user);
        foreach (['user.dashboard', 'student.appointments.create', 'student.appointments', 'student.history', 'student.profile', 'student.nurse.schedule'] as $name) {
            $check(route($name));
        }

        $this->actingAs($nurse);
        foreach (['nurse.dashboard', 'nurse.queue', 'nurse.students', 'nurse.appointments', 'nurse.consultations', 'nurse.clinic.records', 'nurse.profile', 'nurse.schedule', 'nurse.report', 'nurse.letters'] as $name) {
            $check(route($name));
        }
        $check(route('nurse.students.show', $student));
        $check(route('nurse.clinic.records.show', $record));

        $this->actingAs($admin);
        foreach (['admin.dashboard', 'admin.users.index', 'admin.registration.create', 'admin.students.index', 'admin.nurses.index', 'admin.nurses.create', 'admin.library.index', 'admin.library.create', 'admin.archive.index'] as $name) {
            $check(route($name));
        }
        $check(route('admin.users.show', $user));
        $check(route('admin.students.show', $student));
        $check(route('admin.nurses.show', $nurse));
    }
}
