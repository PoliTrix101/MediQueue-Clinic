<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class NurseAccountTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->nurse = User::factory()->create([
            'role' => 'nurse',
            'email' => 'nina@example.com',
            'password' => Hash::make('old-password'),
        ]);
    }

    // Returns the temporary password that the admin sees.
    private function resetPassword(): string
    {
        $this->actingAs($this->admin)
            ->post(route('admin.users.temporary-password', $this->nurse))
            ->assertRedirect(route('admin.nurses.show', $this->nurse));

        return session('temporary_password')['password'];
    }

    private function login(string $password)
    {
        $this->post(route('logout'));

        return $this->post(route('login'), ['email' => 'nina@example.com', 'password' => $password]);
    }

    public function test_admin_can_give_a_nurse_a_temporary_password_that_is_shown_once(): void
    {
        $page = route('admin.nurses.show', $this->nurse);
        $this->actingAs($this->admin)->get($page)->assertOk()
            ->assertSee('Set by nurse')
            ->assertSee('New temporary password')
            ->assertDontSee('view only');

        $temporary = $this->resetPassword();
        $this->get($page)->assertOk()->assertSee($temporary)->assertSee('Still temporary');
        $this->get($page)->assertOk()->assertDontSee($temporary);

        $this->login('old-password')->assertSessionHasErrors('email');
        $this->login($temporary)->assertSessionHasNoErrors()->assertRedirect(route('nurse.dashboard'));
    }

    public function test_nurse_sets_their_own_password_before_they_can_use_the_nurse_pages(): void
    {
        $temporary = $this->resetPassword();
        $this->login($temporary);

        foreach (['nurse.dashboard', 'nurse.queue', 'nurse.students', 'nurse.storage', 'nurse.profile', 'nurse.schedule'] as $page) {
            $this->get(route($page))->assertRedirect(route('password.edit'));
        }
        $this->get(route('password.edit'))->assertOk()->assertSee('Set your own password');

        $this->put(route('password.update'), [
            'current_password' => $temporary,
            'password' => 'my-own-password',
            'password_confirmation' => 'my-own-password',
        ])->assertSessionHasNoErrors()->assertRedirect(route('nurse.dashboard'));

        foreach (['nurse.dashboard', 'nurse.queue', 'nurse.profile'] as $page) {
            $this->get(route($page))->assertOk();
        }
        $this->get(route('password.edit'))->assertOk()->assertSee(route('nurse.profile'))->assertDontSee(route('student.profile'));

        $this->login($temporary)->assertSessionHasErrors('email');
        $this->login('my-own-password')->assertRedirect(route('nurse.dashboard'));
    }

    private function create(array $changes = [])
    {
        return $this->actingAs($this->admin)->post(route('admin.nurses.store'), $changes + [
            'first_name' => 'Joy', 'last_name' => 'Reyes', 'nurse_position' => 'Clinic Nurse', 'email' => ' Joy.Reyes@Example.com ', 'id_checked' => '1',
        ]);
    }

    public function test_admin_creates_a_nurse_account_and_the_nurse_can_start(): void
    {
        $this->actingAs($this->admin)->get(route('admin.nurses.index'))->assertOk()->assertSee(route('admin.nurses.create'));
        $this->get(route('admin.nurses.create'))->assertOk()->assertSee(User::NURSE_POSITIONS);

        $this->create()->assertSessionHasNoErrors();
        $joy = User::firstWhere('email', 'joy.reyes@example.com');
        $this->assertSame(['Joy Reyes', 'nurse', 'Clinic Nurse', 'out', true], [$joy->name, $joy->role, $joy->nurse_position, $joy->nurse_status, $joy->must_change_password]);
        $temporary = session('temporary_password')['password'];
        $this->assertNotSame($temporary, $joy->password);

        $page = route('admin.nurses.show', $joy);
        $this->get($page)->assertOk()->assertSee($temporary)->assertSee('Give these login details to the nurse')->assertSee('Still temporary');
        $this->get($page)->assertOk()->assertDontSee($temporary);
        $this->get(route('admin.nurses.index'))->assertSee('Joy Reyes')->assertSee('Temporary password');

        $this->post(route('logout'));
        $this->post(route('login'), ['email' => 'joy.reyes@example.com', 'password' => $temporary])->assertRedirect(route('nurse.dashboard'));
        $this->get(route('nurse.dashboard'))->assertRedirect(route('password.edit'));
        $this->put(route('password.update'), ['current_password' => $temporary, 'password' => 'my-own-password', 'password_confirmation' => 'my-own-password'])->assertRedirect(route('nurse.dashboard'));
        $this->get(route('nurse.dashboard'))->assertOk();
    }

    public function test_a_nurse_account_needs_a_checked_id_and_a_new_email(): void
    {
        $this->create(['id_checked' => null])->assertSessionHasErrors('id_checked');
        $this->create(['nurse_position' => 'Doctor'])->assertSessionHasErrors('nurse_position');
        $this->create(['first_name' => ''])->assertSessionHasErrors('first_name');
        $this->create(['email' => 'NINA@example.com'])->assertSessionHasErrors(['email' => 'This email already has a MediQueue account. Use another email of the nurse.']);
        $this->assertSame(1, User::where('role', 'nurse')->count());

        // The form cannot be used to make an admin.
        $this->create(['role' => 'admin', 'must_change_password' => '0'])->assertSessionHasNoErrors();
        $this->assertSame(['nurse', true], [User::firstWhere('name', 'Joy Reyes')->role, User::firstWhere('name', 'Joy Reyes')->must_change_password]);
    }

    public function test_only_admins_can_create_a_nurse_account(): void
    {
        $this->post(route('admin.nurses.store'))->assertRedirect(route('login'));

        foreach (['nurse', 'user', 'staff'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]));
            $this->get(route('admin.nurses.create'))->assertForbidden();
            $this->post(route('admin.nurses.store'), ['first_name' => 'Joy'])->assertForbidden();
        }
        $this->assertSame(2, User::where('role', 'nurse')->count());
    }

    public function test_admin_and_student_accounts_get_no_temporary_password(): void
    {
        foreach (['admin', 'user'] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($this->admin)->post(route('admin.users.temporary-password', $user))
                ->assertNotFound()
                ->assertSessionMissing('temporary_password');
            $this->assertSame($user->password, $user->fresh()->password);
        }
    }

    public function test_only_admins_can_create_a_temporary_password(): void
    {
        $this->post(route('admin.users.temporary-password', $this->nurse))->assertRedirect(route('login'));

        foreach (['nurse', 'user', 'staff'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]))
                ->post(route('admin.users.temporary-password', $this->nurse))
                ->assertForbidden();
        }

        $this->assertSame($this->nurse->password, $this->nurse->fresh()->password);
    }
}
