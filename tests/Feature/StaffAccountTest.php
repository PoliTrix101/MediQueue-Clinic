<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffAccountTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    private function register(array $values = [])
    {
        return $this->actingAs($this->admin)->post(route('admin.registration.store'), $values + [
            'first_name' => 'Ben',
            'last_name' => 'Reyes',
            'position' => 'Janitor',
            'student_id' => 'EMP-7',
            'email' => 'ben@example.com',
            'id_checked' => '1',
        ]);
    }

    private function login(string $password)
    {
        $this->post(route('logout'));

        return $this->post(route('login'), ['email' => 'ben@example.com', 'password' => $password]);
    }

    private function changePassword(string $current, string $new, ?string $again = null)
    {
        return $this->put(route('password.update'), [
            'current_password' => $current,
            'password' => $new,
            'password_confirmation' => $again ?? $new,
        ]);
    }

    public function test_staff_set_their_own_password_before_they_can_use_the_student_pages(): void
    {
        $this->register()->assertSessionHasNoErrors();
        $temporary = session('temporary_password')['password'];
        $this->get(route('admin.registration.create'))->assertOk()->assertSee($temporary)->assertSee('Still temporary');
        $this->get(route('admin.registration.create'))->assertDontSee($temporary);

        $this->login($temporary)->assertRedirect(route('user.dashboard'));
        foreach (['user.dashboard', 'student.appointments.create', 'student.profile'] as $page) {
            $this->get(route($page))->assertRedirect(route('password.edit'));
        }
        $this->get(route('password.edit'))->assertOk()->assertSee('Set your own password');

        $this->changePassword('wrong', 'my-own-password')->assertSessionHasErrors('current_password');
        $this->changePassword($temporary, $temporary)->assertSessionHasErrors('password');
        $this->changePassword($temporary, 'my-own-password', 'something-else')->assertSessionHasErrors('password');
        $this->assertTrue(User::firstWhere('email', 'ben@example.com')->must_change_password);

        $this->changePassword($temporary, 'my-own-password')->assertRedirect(route('user.dashboard'));
        // After that comes the privacy notice, once.
        $this->get(route('user.dashboard'))->assertRedirect(route('privacy.ask'));
        $this->post(route('privacy.agree'), ['privacy' => '1'])->assertRedirect(route('user.dashboard'));
        foreach (['user.dashboard', 'student.appointments.create', 'student.appointments', 'student.history', 'student.nurse.schedule', 'password.edit'] as $page) {
            $this->get(route($page))->assertOk();
        }
        $this->get(route('student.profile'))->assertOk()->assertSee('Staff ID')->assertSee('Janitor')->assertDontSee('Year level');

        $this->login($temporary)->assertSessionHasErrors('email');
        $this->login('my-own-password')->assertRedirect(route('user.dashboard'));
    }

    public function test_admin_can_replace_a_lost_password_of_staff_only(): void
    {
        $this->register();
        $user = User::firstWhere('email', 'ben@example.com');
        $first = session('temporary_password')['password'];

        $this->post(route('admin.users.temporary-password', $user))->assertRedirect(route('admin.users.show', $user));
        $second = session('temporary_password')['password'];
        $this->get(route('admin.users.show', $user))->assertOk()->assertSee($second)->assertSee('EMP-7');

        $this->post(route('admin.users.temporary-password', $this->admin))->assertNotFound();

        $this->login($first)->assertSessionHasErrors('email');
        $this->login($second)->assertSessionHasNoErrors();
    }

    public function test_registration_needs_a_checked_id_and_new_details(): void
    {
        $this->register(['id_checked' => null, 'position' => 'Administrator'])->assertSessionHasErrors(['id_checked', 'position']);
        $this->assertSame(0, Student::count());

        $this->register()->assertSessionHasNoErrors();
        $this->register()->assertSessionHasErrors(['email', 'student_id']);
        $this->assertSame(1, Student::count());
    }

    public function test_only_admins_can_register_staff(): void
    {
        foreach (['nurse', 'user', 'staff'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]));
            $this->get(route('admin.registration.create'))->assertForbidden();
            $this->post(route('admin.registration.store'))->assertForbidden();
        }
        $this->actingAs(User::factory()->create(['role' => 'user']))->get(route('password.edit'))->assertForbidden();
    }

    public function test_nurse_sees_the_position_and_staff_are_not_listed_as_students(): void
    {
        $this->register();
        $staff = Student::firstWhere('student_id', 'EMP-7');
        $this->get(route('admin.students.index'))->assertDontSee('ben@example.com');

        $appointment = Appointment::create(['student_id' => $staff->id, 'appointment_date' => today(), 'appointment_time' => '14:00', 'status' => 'approved']);

        $this->actingAs(User::factory()->create(['role' => 'nurse']));
        foreach (['nurse.dashboard', 'nurse.queue', 'nurse.appointments', 'nurse.consultations', 'nurse.students'] as $page) {
            $this->get(route($page))->assertOk()->assertSee('Janitor');
        }
        $this->get(route('nurse.students.show', $staff))->assertSee('Staff information')->assertSee('Janitor');
        $this->get(route('nurse.consultation', $appointment->id))->assertOk()->assertSee('Janitor')->assertDontSee('Year level');
    }

    public function test_login_page_explains_how_staff_get_an_account(): void
    {
        $this->get(route('login'))->assertOk()
            ->assertSee('Are you Admin Staff with no account in LLCC?')
            ->assertSee('Bring 1 valid ID');
    }
}
