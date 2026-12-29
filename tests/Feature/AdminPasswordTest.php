<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminPasswordTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_admin_changes_the_own_password(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'email' => 'boss@example.com', 'password' => Hash::make('old-password')]);
        $this->actingAs($admin)->get(route('admin.dashboard'))->assertSee('Change Password')->assertSee(route('password.edit'));
        $this->get(route('password.edit'))->assertOk()->assertSee(route('admin.dashboard'));

        $change = fn (string $current, string $new) => $this->put(route('password.update'), ['current_password' => $current, 'password' => $new, 'password_confirmation' => $new]);
        $change('wrong-password', 'new-password')->assertSessionHasErrors('current_password');
        $change('old-password', 'short')->assertSessionHasErrors('password');
        $this->assertTrue(Hash::check('old-password', $admin->fresh()->password));

        $change('old-password', 'new-password')->assertSessionHasNoErrors()->assertRedirect(route('admin.dashboard'));
        $this->post(route('logout'));
        $this->post(route('login'), ['email' => 'boss@example.com', 'password' => 'old-password'])->assertSessionHasErrors();
        $this->post(route('login'), ['email' => 'boss@example.com', 'password' => 'new-password'])->assertRedirect(route('admin.dashboard'));
    }

    public function test_students_have_no_password_page(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']))->get(route('password.edit'))->assertForbidden();
    }
}
