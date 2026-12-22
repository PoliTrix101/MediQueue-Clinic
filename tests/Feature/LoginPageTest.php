<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LoginPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_comes_first_and_a_lost_password_has_a_way_out(): void
    {
        $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['Continue with Google', 'or use a MediQueue password', 'name="password"', 'data-open="passwordHelp"', 'id="passwordHelp"'], false)
            ->assertDontSee('role="alert"', false)
            ->assertDontSee('autofocus');
    }

    public function test_an_error_shows_next_to_the_login_it_belongs_to(): void
    {
        // Password: inside its form, with the email kept and the cursor in the password box.
        $this->from(route('login'))->followingRedirects()
            ->post(route('login'), ['email' => 'ana@example.com', 'password' => 'wrong'])
            ->assertSeeInOrder(['Continue with Google', 'MediQueue password is incorrect', 'value="ana@example.com"', 'autofocus'], false);

        // Google: above its button.
        config(['services.google.client_id' => null]);
        $this->followingRedirects()->get(route('google.redirect'))
            ->assertSeeInOrder(['Google login is not set up yet', 'Continue with Google'])
            ->assertDontSee('autofocus');
    }

    public function test_a_login_page_that_was_open_too_long_asks_to_log_in_again(): void
    {
        // Laravel does not check the page token in the testing environment.
        $this->app['env'] = 'local';

        $this->post(route('login'), ['email' => 'ana@example.com', 'password' => 'secret'])
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors(['email' => 'This page was open for too long. Please log in again.'])
            ->assertSessionHasInput('email', 'ana@example.com')
            ->assertSessionMissing('_old_input.password');

        // Only the login page does this.
        $this->post(route('logout'))->assertStatus(419);
    }
}
