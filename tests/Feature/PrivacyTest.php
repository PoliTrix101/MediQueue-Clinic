<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Students and staff agree to the privacy notice once, before MediQueue keeps their details. */
class PrivacyTest extends TestCase
{
    use RefreshDatabase;

    private function person(string $role, array $details = self::CONTACTS): User
    {
        $user = User::factory()->create(['role' => $role, 'privacy_agreed_at' => null]);
        Student::create(['user_id' => $user->id, 'student_id' => "$role-1", 'first_name' => 'Ana', 'last_name' => 'Cruz', ...$details]);

        return $user;
    }

    public function test_everybody_can_read_the_notice(): void
    {
        $this->get(route('login'))->assertSee(route('privacy'));
        $this->get(route('privacy'))->assertOk()->assertSee('Data Privacy Act of 2012')->assertSee(config('clinic.privacy_contact'))
            ->assertSee('Your chat is not saved.')->assertDontSee('Cloudflare');

        config(['chatbot.ai' => ['driver' => 'cloudflare', 'account' => 'a', 'token' => 't', 'model' => 'm']]);
        $this->get(route('privacy'))->assertSee('Cloudflare');
    }

    public function test_older_accounts_and_staff_are_asked_once(): void
    {
        foreach (['user' => self::CONTACTS, 'staff' => ['position' => 'Janitor']] as $role => $details) {
            $this->actingAs($user = $this->person($role, $details));

            foreach (['user.dashboard', 'student.appointments', 'student.history', 'student.profile'] as $page) {
                $this->get(route($page))->assertRedirect(route('privacy.ask'));
            }
            $this->post(route('student.appointments.store'))->assertRedirect(route('privacy.ask'));
            $this->get(route('privacy.ask'))->assertOk()->assertSee(route('privacy'));

            $this->post(route('privacy.agree'))->assertSessionHasErrors('privacy');
            $this->assertNull($user->fresh()->privacy_agreed_at);

            $this->travelTo('2026-03-10 09:00:00');
            $this->post(route('privacy.agree'), ['privacy' => '1'])->assertRedirect(route('user.dashboard'));
            $this->get(route('user.dashboard'))->assertOk();
            $this->get(route('student.profile'))->assertSee('You agreed to the privacy notice on March 10, 2026.');

            // The first date stays.
            $this->travelTo('2026-04-10 09:00:00');
            $this->get(route('privacy.ask'))->assertRedirect(route('user.dashboard'));
            $this->post(route('privacy.agree'), ['privacy' => '1']);
            $this->assertSame('2026-03-10', $user->fresh()->privacy_agreed_at->toDateString());
        }
    }

    public function test_new_students_agree_with_their_details(): void
    {
        $user = User::factory()->create(['role' => 'user', 'privacy_agreed_at' => null]);
        $details = ['student_id' => 'S-9', 'first_name' => 'Ben', 'last_name' => 'Reyes', ...self::CONTACTS];
        $this->actingAs($user);
        $this->get(route('privacy.ask'))->assertRedirect(route('student.details.create'));
        $this->get(route('student.details.create'))->assertSee('name="privacy"', false);

        $this->post(route('student.details.store'), $details)->assertSessionHasErrors('privacy');
        $this->assertSame(0, Student::count());

        $this->post(route('student.details.store'), $details + ['privacy' => '1'])->assertSessionHasNoErrors();
        $this->assertNotNull($user->fresh()->privacy_agreed_at);
        $this->assertSame('S-9', Student::sole()->student_id);
    }

    public function test_an_older_student_with_missing_details_answers_everything_on_one_page(): void
    {
        $user = $this->person('user', []);
        $this->actingAs($user)->get(route('student.details.create'))->assertSee('name="privacy"', false);
        $this->post(route('student.details.store'), self::CONTACTS)->assertSessionHasErrors('privacy');
        $this->post(route('student.details.store'), self::CONTACTS + ['privacy' => '1'])->assertRedirect(route('user.dashboard'));
        $this->assertNotNull($user->fresh()->privacy_agreed_at);
        $this->assertSame('None', $user->student->fresh()->allergies);
    }

    public function test_nurses_and_admins_are_not_asked_and_the_admin_sees_who_agreed(): void
    {
        $student = $this->person('user');
        $nurse = User::factory()->create(['role' => 'nurse', 'privacy_agreed_at' => null]);
        $this->actingAs($nurse)->get(route('nurse.dashboard'))->assertOk();
        $this->get(route('privacy.ask'))->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin', 'privacy_agreed_at' => null]))->get(route('admin.dashboard'))->assertOk();
        $this->get(route('admin.users.show', $student))->assertSee('Not agreed yet');
        $student->agreeToPrivacy();
        $this->get(route('admin.users.show', $student))->assertSee('Agreed on ' . today()->format('F j, Y'));
        $this->get(route('admin.users.show', $nurse))->assertDontSee('Not agreed yet');
    }
}
