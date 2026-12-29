<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Allergies and health conditions: students give them, and the nurse sees them before giving medicine. */
class HealthInformationTest extends TestCase
{
    use RefreshDatabase;

    private const NOT_ASKED = ['allergies' => null, 'health_conditions' => null];

    private const NOTES = ['visit_type' => 'illness', 'symptoms' => 'Fever', 'treatment' => 'Rest'];

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->nurse = User::factory()->create(['role' => 'nurse']);
    }

    private function person(array $values = [], string $role = 'user'): Student
    {
        return User::factory()->create(['role' => $role, 'name' => 'Ana Cruz'])->student()->create($values + [
            'student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS,
        ]);
    }

    // Load the user again, as each real request does.
    private function visitAs(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($user->fresh());
    }

    private function openVisit(Student $student): Appointment
    {
        return Appointment::create([
            'student_id' => $student->id, 'appointment_date' => today(), 'appointment_time' => now()->format('H:i:s'),
            'status' => 'in_consultation', 'walk_in' => true, 'visit_type' => 'illness',
        ]);
    }

    private function healthOf(Student $student): array
    {
        return array_values($student->fresh()->only(['allergies', 'health_conditions']));
    }

    public function test_a_new_student_must_answer_and_none_is_an_answer(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'user']));
        $details = ['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS];

        $this->get(route('student.details.create'))->assertOk()->assertSee('Health information')->assertSee('Only you and the clinic nurse can see it');
        $this->post(route('student.details.store'), ['allergies' => ' ', 'health_conditions' => ''] + $details)
            ->assertSessionHasErrors(['allergies' => 'Write your allergies. If you have none, write “None”.', 'health_conditions']);
        $this->assertDatabaseCount('students', 0);

        $this->post(route('student.details.store'), ['allergies' => 'Penicillin'] + $details)->assertSessionHasNoErrors();
        $this->assertSame(['Penicillin', 'None'], $this->healthOf(Student::sole()));
    }

    public function test_an_older_student_is_asked_once(): void
    {
        $ana = $this->person(self::NOT_ASKED);
        $page = route('student.details.create');

        $this->visitAs($ana->user)->get(route('user.dashboard'))->assertRedirect($page);
        // The contacts are filled in already.
        $this->get($page)->assertOk()->assertSee('name="allergies"', false)->assertSee('value="Rosa Cruz"', false);
        $this->post($page, ['allergies' => 'Shrimp'] + self::CONTACTS)->assertSessionHasNoErrors()->assertRedirect(route('user.dashboard'));

        $this->visitAs($ana->user)->get(route('user.dashboard'))->assertOk();
        $this->get($page)->assertRedirect(route('user.dashboard'));
        $this->assertSame(['Shrimp', 'None'], $this->healthOf($ana));
    }

    public function test_students_change_it_in_their_profile_and_staff_may_leave_it_empty(): void
    {
        $ana = $this->person();
        $this->visitAs($ana->user)->put(route('student.profile.update'), ['allergies' => ''] + self::CONTACTS)->assertSessionHasErrors('allergies');
        $this->put(route('student.profile.update'), ['health_conditions' => 'Asthma'] + self::CONTACTS)->assertSessionHasNoErrors();
        $this->assertSame(['None', 'Asthma'], $this->healthOf($ana));
        $this->visitAs($ana->user)->get(route('student.profile'))->assertOk()->assertSee('Asthma');

        $fidel = $this->person(['student_id' => 'EMP-1', 'position' => 'Janitor'] + self::NOT_ASKED, 'staff');
        $name = ['first_name' => 'Fidel', 'last_name' => 'Reyes'];
        $this->visitAs($fidel->user)->get(route('user.dashboard'))->assertOk();
        $this->get(route('student.profile'))->assertOk()->assertSee('name="allergies"', false);
        $this->put(route('student.profile.update'), $name + self::NOT_ASKED)->assertSessionHasNoErrors();
        $this->put(route('student.profile.update'), $name + ['allergies' => 'Aspirin'])->assertSessionHasNoErrors();
        $this->assertSame(['Aspirin', null], $this->healthOf($fidel));
    }

    public function test_the_nurse_is_warned_during_the_visit(): void
    {
        $page = fn (array $health) => $this->actingAs($this->nurse)
            ->get(route('nurse.consultation', $this->openVisit($this->person($health + ['student_id' => uniqid()]))->id))->assertOk();

        // Before everything else, and again right before the treatment.
        $page(['allergies' => 'Penicillin'])
            ->assertSeeInOrder(['health-alert', 'Allergies', 'Penicillin', 'Consultation notes', 'name="diagnosis"', 'input-risk', 'Penicillin', 'name="treatment"'], false)
            ->assertDontSee('before you give medicine');

        foreach (['None', 'none.', 'N/A', 'Wala', 'No known allergies'] as $none) {
            $page(['allergies' => $none])->assertDontSee('health-alert')->assertDontSee('input-risk')->assertDontSee('before you give medicine');
        }

        // Words that the system does not know are shown, to be safe.
        foreach (['None, but eggs make me itch', 'Ask me', 'Nono'] as $unsure) {
            $page(['allergies' => $unsure])->assertSee('health-alert')->assertSee('input-risk');
        }

        $page(self::NOT_ASKED)->assertDontSee('health-alert')->assertSee('Ask Ana about allergies and health conditions before you give medicine.');
        $page(['allergies' => 'Eggs', 'health_conditions' => null])->assertSee('health-alert')->assertSee('Ask Ana about health conditions before you give medicine.');
    }

    public function test_what_the_nurse_asks_during_the_visit_is_saved_to_the_profile(): void
    {
        $ana = $this->person(self::NOT_ASKED);
        $visit = $this->openVisit($ana);
        $complete = route('nurse.consultation.complete', $visit->id);

        $this->actingAs($this->nurse)->post($complete, ['allergies' => str_repeat('x', 501)] + self::NOTES)->assertSessionHasErrors('allergies');
        // Nothing is saved while the notes are not complete.
        $this->post($complete, ['allergies' => 'Eggs', 'symptoms' => ''] + self::NOTES)->assertSessionHasErrors('symptoms');
        $this->assertSame([null, null], $this->healthOf($ana));

        $this->post($complete, ['allergies' => 'Eggs', 'health_conditions' => 'None'] + self::NOTES)->assertSessionHasNoErrors();
        $this->assertSame(['Eggs', 'None'], $this->healthOf($ana));

        // Correcting a finished visit is not about the health of today.
        $this->get(route('nurse.consultation', $visit->id))->assertOk()->assertDontSee('name="allergies"', false)->assertDontSee('health-alert');
        $this->post($complete, ['notes' => 'Corrected'] + self::NOTES)->assertSessionHasNoErrors();
        $this->assertSame(['Eggs', 'None'], $this->healthOf($ana));
    }

    public function test_it_is_also_saved_when_an_emergency_comes_in(): void
    {
        $ana = $this->person(self::NOT_ASKED);
        $hold = route('nurse.consultation.hold', $this->openVisit($ana)->id);

        // What cannot be saved does not stop the nurse.
        $this->actingAs($this->nurse)->post($hold, ['allergies' => 'Eggs', 'health_conditions' => str_repeat('x', 501)])->assertRedirect(route('nurse.walk-in.create'));
        $this->assertSame(['Eggs', null], $this->healthOf($ana));
        $this->post($hold, ['allergies' => ['x'], 'health_shown' => 'x'])->assertRedirect(route('nurse.walk-in.create'));
        $this->assertSame(['Eggs', null], $this->healthOf($ana));
    }

    public function test_a_page_that_was_open_for_a_while_does_not_undo_newer_answers(): void
    {
        $ana = $this->person();
        $shown = ['health_shown' => ['allergies' => 'None', 'health_conditions' => 'None']];
        $boxes = ['allergies' => 'None', 'health_conditions' => 'Asthma'];
        $visit = $this->openVisit($ana);

        $saves = [
            fn () => $this->visitAs($this->nurse)->post(route('nurse.consultation.complete', $visit->id), $shown + $boxes + self::NOTES),
            fn () => $this->visitAs($this->nurse)->put(route('nurse.students.health', $ana), $shown + $boxes),
            fn () => $this->visitAs($ana->user)->put(route('student.profile.update'), $shown + $boxes + self::CONTACTS),
        ];

        foreach ($saves as $save) {
            // Somebody else writes the allergy after the page was opened.
            $ana->update(['allergies' => 'Penicillin', 'health_conditions' => 'None']);
            $save()->assertSessionHasNoErrors();
            $this->assertSame(['Penicillin', 'Asthma'], $this->healthOf($ana));
        }
    }

    public function test_the_nurse_corrects_it_on_the_profile(): void
    {
        $ana = $this->person(['allergies' => 'Penicilin', 'health_conditions' => null]);
        $page = route('nurse.students.show', $ana);

        $this->actingAs($this->nurse)->get($page)->assertOk()->assertSeeInOrder(['is-risk', 'Penicilin', 'Nobody has asked yet'], false);
        $this->put(route('nurse.students.health', $ana), ['allergies' => 'Penicillin', 'health_conditions' => 'None', 'first_name' => 'X', 'health_shown' => ['allergies' => 'Penicilin']])->assertRedirect($page);
        $this->assertSame(['Penicillin', 'None'], $this->healthOf($ana));
        $this->assertSame('Ana', $ana->fresh()->first_name);

        // Emptying a box means that it must be asked again.
        $this->put(route('nurse.students.health', $ana), ['allergies' => '', 'health_conditions' => 'None', 'health_shown' => ['allergies' => 'Penicillin', 'health_conditions' => 'None']])->assertRedirect($page);
        $this->assertSame([null, 'None'], $this->healthOf($ana));
    }

    public function test_only_the_nurse_and_the_person_can_see_it(): void
    {
        $ana = $this->person(['allergies' => 'Penicillin', 'health_conditions' => 'Epilepsy']);
        $admin = User::factory()->create(['role' => 'admin']);

        foreach (['admin.students.show', 'admin.users.show'] as $page) {
            $this->visitAs($admin)->get(route($page, $page === 'admin.users.show' ? $ana->user : $ana))->assertOk()->assertDontSee('Penicillin')->assertDontSee('Epilepsy');
        }
        foreach ([$admin, $ana->user] as $user) {
            $this->visitAs($user)->put(route('nurse.students.health', $ana), ['allergies' => 'None'])->assertForbidden();
        }
        $this->assertSame(['Penicillin', 'Epilepsy'], $this->healthOf($ana));
        $this->assertStringNotContainsString('Penicillin', $ana->fresh()->toJson());
    }

    public function test_signing_up_keeps_what_the_nurse_wrote_for_somebody_without_an_account(): void
    {
        foreach ([
            ['Penicillin', 'None', 'Penicillin'],
            ['Penicillin', 'penicillin and eggs', 'penicillin and eggs'],
            ['Penicillin', 'Eggs', "Penicillin\nEggs"],
            ['None', 'Eggs', 'Eggs'],
            [null, 'Eggs', 'Eggs'],
        ] as $i => [$nurse, $student, $saved]) {
            $ana = Student::create(['student_id' => "S-$i", 'first_name' => 'Ana', 'last_name' => 'Cruz', 'allergies' => $nurse]);
            $user = User::factory()->create(['role' => 'user', 'name' => 'Ana Cruz']);

            $this->visitAs($user)->post(route('student.details.store'), ['student_id' => "S-$i", 'first_name' => 'Ana', 'last_name' => 'Cruz', 'allergies' => $student] + self::CONTACTS)->assertSessionHasNoErrors();
            $this->assertSame([$user->id, $saved, 'None'], array_values($ana->fresh()->only(['user_id', 'allergies', 'health_conditions'])));
        }
    }
}
