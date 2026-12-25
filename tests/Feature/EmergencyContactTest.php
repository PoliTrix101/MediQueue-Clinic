<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EmergencyContactTest extends TestCase
{
    use RefreshDatabase;

    private function student(array $values = []): Student
    {
        return User::factory()->create(['role' => 'user'])->student()->create($values + [
            'student_id' => '2026-001', 'first_name' => 'Ana', 'last_name' => 'Cruz',
        ]);
    }

    // Load the user again, as each real request does.
    private function visitAs(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($user->fresh());
    }

    public function test_new_student_must_give_the_contacts_at_sign_up(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $this->get(route('student.details.create'))->assertOk()
            ->assertSee('Emergency contact')->assertSee('Relationship')->assertSee('Parent / Guardian');

        $details = ['student_id' => '2026-001', 'first_name' => 'Ana', 'last_name' => 'Cruz'];
        $this->post(route('student.details.store'), $details)->assertSessionHasErrors(array_keys(self::CONTACTS));
        $this->assertDatabaseCount('students', 0);

        $this->post(route('student.details.store'), $details + self::CONTACTS)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('students', self::CONTACTS + ['student_id' => '2026-001']);
    }

    public function test_older_student_gives_the_missing_contacts_once_before_using_the_pages(): void
    {
        // One contact is already there, so only part of it is missing.
        $student = $this->student(['guardian_name' => 'Pedro Cruz']);
        $details = route('student.details.create');

        $this->visitAs($student->user)->get(route('user.dashboard'))->assertRedirect($details);
        $this->get($details)->assertOk()->assertSee('Emergency contact')
            ->assertSee('value="Pedro Cruz"', false)->assertDontSee('name="student_id"', false);

        $this->post(route('student.details.store'), ['guardian_contact' => ''] + self::CONTACTS)->assertSessionHasErrors('guardian_contact');
        $this->visitAs($student->user)->get(route('user.dashboard'))->assertRedirect($details);

        // Only the contacts are saved, not other values someone adds to the form.
        $this->post(route('student.details.store'), self::CONTACTS + ['student_id' => 'OTHER', 'first_name' => 'Eve'])
            ->assertSessionHasNoErrors()->assertRedirect(route('user.dashboard'));
        $this->assertDatabaseHas('students', self::CONTACTS + ['id' => $student->id, 'student_id' => '2026-001', 'first_name' => 'Ana']);

        $this->visitAs($student->user)->get(route('user.dashboard'))->assertOk();
        $this->get($details)->assertRedirect(route('user.dashboard'));
    }

    public function test_student_can_change_the_contacts_and_the_clinic_sees_them(): void
    {
        $student = $this->student(self::CONTACTS);
        $name = ['first_name' => 'Ana', 'last_name' => 'Cruz'];
        $changed = ['emergency_name' => 'Liza Reyes', 'emergency_relationship' => 'Mother'] + self::CONTACTS;

        $this->visitAs($student->user)->put(route('student.profile.update'), $name)->assertSessionHasErrors(array_keys(self::CONTACTS));
        $this->assertDatabaseHas('students', self::CONTACTS + ['id' => $student->id]);

        $this->put(route('student.profile.update'), $name + $changed + ['section' => 'Sampaguita'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('students', $changed + ['id' => $student->id, 'section' => 'Sampaguita']);
        $this->visitAs($student->user)->get(route('student.profile'))->assertOk()
            ->assertSee('value="Liza Reyes"', false)->assertSee('value="Pedro Cruz"', false);

        $appointment = Appointment::create([
            'student_id' => $student->id, 'appointment_date' => today(), 'appointment_time' => '09:00', 'reason' => 'Fever', 'status' => 'approved',
        ]);

        $nurse = User::factory()->create(['role' => 'nurse']);
        $admin = User::factory()->create(['role' => 'admin']);
        $inOrder = ['Sampaguita', 'Liza Reyes', 'Mother', '09171234567', 'Pedro Cruz', '09181234567'];
        $this->actingAs($nurse)->get(route('nurse.students.show', $student))->assertOk()->assertSeeInOrder($inOrder);
        $this->actingAs($nurse)->get(route('nurse.consultation', $appointment->id))->assertOk()
            ->assertSee('Sampaguita')->assertSee('Liza Reyes, Mother, 09171234567')->assertSee('Pedro Cruz, 09181234567');
        $this->actingAs($admin)->get(route('admin.students.show', $student))->assertOk()->assertSeeInOrder($inOrder);
    }

    public function test_staff_are_not_asked_for_contacts(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $staff->student()->create(['student_id' => 'EMP-7', 'first_name' => 'Ben', 'last_name' => 'Reyes', 'position' => 'Janitor']);

        $this->actingAs($staff)->get(route('user.dashboard'))->assertOk();
        $this->get(route('student.profile'))->assertOk()->assertDontSee('Parent / Guardian');
        $this->put(route('student.profile.update'), ['first_name' => 'Ben', 'last_name' => 'Santos'])->assertSessionHasNoErrors();
        $this->assertSame('Santos', $staff->student()->sole()->last_name);
    }
}
