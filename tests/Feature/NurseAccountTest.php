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
