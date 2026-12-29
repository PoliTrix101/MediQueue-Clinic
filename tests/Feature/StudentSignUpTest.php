<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use App\Notifications\StudentAccountReady;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Tests\TestCase;

class StudentSignUpTest extends TestCase
{
    use RefreshDatabase;

    private const PAGES = ['user.dashboard', 'student.appointments.create', 'student.appointments', 'student.history', 'student.profile', 'student.nurse.schedule'];

    private function google(array $values = [])
    {
        $raw = $values + [
            'email' => 'Ana.Cruz@llcc.edu.ph',
            'email_verified' => true,
            'hd' => 'llcc.edu.ph',
            'name' => 'Ana Dela Cruz',
            'given_name' => 'Ana',
            'family_name' => 'Dela Cruz',
        ];

        Socialite::shouldReceive('driver->user')->once()->andReturn(
            (new GoogleUser)->setRaw($raw)->map(['email' => $raw['email'], 'name' => $raw['name']])
        );

        return $this->get(route('google.callback'));
    }

    private function details(array $values = [])
    {
        return $this->post(route('student.details.store'), $values + [
            'student_id' => '2026-001',
            'first_name' => 'Ana',
            'last_name' => 'Dela Cruz',
            'course' => 'Hospitality Management',
            'year_level' => '1st Year',
            'section' => 'A',
            ...self::CONTACTS,
            'privacy' => '1',
        ]);
    }

    public function test_new_student_logs_in_with_the_school_account_and_gives_a_student_id(): void
    {
        $this->google()->assertRedirect(route('user.dashboard'));

        $user = User::sole();
        $this->assertAuthenticatedAs($user);
        $this->assertSame(['ana.cruz@llcc.edu.ph', 'user'], [$user->email, $user->role]);
        $this->assertNotNull($user->email_verified_at);

        foreach (self::PAGES as $page) {
            $this->get(route($page))->assertRedirect(route('student.details.create'));
        }
        $this->get(route('student.details.create'))->assertOk()->assertSee('value="Dela Cruz"', false);

        $this->details(['student_id' => ''])->assertSessionHasErrors('student_id');
        $this->details()->assertSessionHasNoErrors()->assertRedirect(route('user.dashboard'));
        // Load the user again, as each real request does.
        $this->app['auth']->forgetGuards();
        foreach (self::PAGES as $page) {
            $this->get(route($page))->assertOk();
        }

        // The details are asked once, and a second login keeps the same account.
        $this->get(route('student.details.create'))->assertRedirect(route('user.dashboard'));
        $this->details(['student_id' => '2026-999'])->assertRedirect(route('user.dashboard'));
        $this->assertSame(['2026-001', 'A'], [Student::sole()->student_id, Student::sole()->section]);

        $this->post(route('logout'));
        $this->google()->assertRedirect(route('user.dashboard'));
        $this->assertAuthenticatedAs(User::sole());

        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->get(route('admin.students.index'))->assertSee('2026-001')->assertSee('ana.cruz@llcc.edu.ph');
    }

    public function test_new_student_gets_one_email_after_the_details_are_saved(): void
    {
        Notification::fake();

        $this->google();
        $this->details(['student_id' => ''])->assertSessionHasErrors('student_id');
        Notification::assertNothingSent();

        $this->details()->assertSessionHasNoErrors();
        $this->app['auth']->forgetGuards();
        $this->details();

        $user = User::sole();
        Notification::assertSentToTimes($user, StudentAccountReady::class, 1);
        Notification::assertCount(1);

        $html = (string) (new StudentAccountReady)->toMail($user)->render();
        $this->assertStringContainsString('Hi Ana,', $html);
        $this->assertStringContainsString('2026-001', $html);
        $this->assertStringContainsString(route('login'), $html);
    }

    public function test_the_account_works_when_the_email_cannot_be_sent(): void
    {
        // Nothing listens on this port, so sending fails at once.
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);
        Mail::purge();

        $this->google();
        $this->details()->assertSessionHasNoErrors()->assertRedirect(route('user.dashboard'));
        $this->assertSame(['2026-001', 'A'], [Student::sole()->student_id, Student::sole()->section]);
    }

    public function test_only_verified_school_accounts_get_a_new_account(): void
    {
        $refused = [
            'personal Gmail' => ['email' => 'ana@gmail.com', 'hd' => null],
            'personal Google account on a school address' => ['hd' => null],
            'not verified' => ['email_verified' => false],
            'other school' => ['email' => 'ana@other.edu.ph', 'hd' => 'other.edu.ph'],
            'look-alike domain' => ['email' => 'ana@notllcc.edu.ph', 'hd' => 'notllcc.edu.ph'],
            'domain in the name' => ['email' => 'llcc.edu.ph@example.com', 'hd' => 'example.com'],
        ];

        foreach ($refused as $case => $values) {
            $this->google($values)->assertRedirect(route('login'))->assertSessionHasErrors('email');
            $this->assertGuest();
            $this->assertSame(0, User::count(), $case);
        }
    }

    public function test_a_school_email_with_a_wrong_password_is_sent_to_google_login(): void
    {
        $login = fn (string $email) => $this->post(route('login'), ['email' => $email, 'password' => 'school-password']);

        $login('Ana@LLCC.edu.ph')->assertSessionHasErrors('email');
        $this->assertStringContainsString('Continue with Google', session('errors')->first('email'));

        $login('ana@example.com')->assertSessionHasErrors('email');
        $this->assertStringNotContainsString('Google', session('errors')->first('email'));
    }

    public function test_every_password_box_has_an_eye(): void
    {
        $this->get(route('login'))->assertOk()->assertSee('data-show-password="password"', false);

        $page = $this->actingAs(User::factory()->create(['role' => 'staff']))->get(route('password.edit'))->assertOk();
        foreach (['current_password', 'password', 'password_confirmation'] as $box) {
            $page->assertSee("data-show-password=\"$box\"", false);
        }
    }

    public function test_a_used_student_id_is_refused(): void
    {
        $other = User::factory()->create(['role' => 'user']);
        $other->student()->create(['student_id' => '2026-001', 'first_name' => 'Ben', 'last_name' => 'Reyes']);

        $this->google();
        $this->details()->assertSessionHasErrors('student_id');
        $this->assertSame($other->id, Student::sole()->user_id);
    }

    public function test_school_accounts_that_already_exist_keep_their_role(): void
    {
        $nurse = User::factory()->create(['role' => 'nurse', 'email' => 'ana.cruz@llcc.edu.ph']);

        $this->google()->assertRedirect(route('nurse.dashboard'));
        $this->assertAuthenticatedAs($nurse);
        $this->get(route('student.details.create'))->assertForbidden();
        $this->details()->assertForbidden();
    }
}
