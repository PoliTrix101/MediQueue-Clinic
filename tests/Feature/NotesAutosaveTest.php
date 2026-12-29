<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The notes of a visit are kept while the nurse types, so leaving the page or a login that ended loses nothing. */
class NotesAutosaveTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    private Appointment $visit;

    protected function setUp(): void
    {
        parent::setUp();

        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $ana = User::factory()->create(['role' => 'user'])->student()->create(['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
        $this->visit = Appointment::create([
            'student_id' => $ana->id, 'appointment_date' => today(), 'appointment_time' => now()->format('H:i:s'),
            'status' => 'in_consultation', 'walk_in' => true, 'visit_type' => 'illness',
        ]);
        $this->actingAs($this->nurse);
    }

    private function type(array $notes)
    {
        return $this->postJson(route('nurse.consultation.draft', $this->visit->id), $notes);
    }

    private function form()
    {
        return $this->get(route('nurse.consultation', $this->visit->id))->assertOk();
    }

    public function test_typed_notes_are_there_when_the_nurse_comes_back(): void
    {
        $this->form()->assertSee('data-autosave', false)->assertSee(route('nurse.consultation.draft', $this->visit->id));

        $this->type(['visit_type' => 'injury', 'symptoms' => 'Fell on the sta', 'time_in' => '10:15', 'skin' => ['Pale'], 'allergies' => 'Eggs', 'health_shown' => ['allergies' => 'None']])
            ->assertOk()->assertJson(['saved' => true])->assertJsonStructure(['token']);

        // The visit goes on as before: nobody is told, it is not on hold, and there is no record yet.
        $this->assertSame(['in_consultation', null], [$this->visit->fresh()->status, $this->visit->fresh()->held_at]);
        $this->assertSame(0, ClinicRecord::count() + $this->visit->student->user->notifications()->count());

        $this->form()->assertSee('Fell on the sta')->assertSee('value="10:15"', false)->assertSee('health-alert')->assertDontSee('Back to Ana');
        $this->assertSame('Eggs', $this->visit->student->fresh()->allergies);

        // What was erased stays erased.
        $this->type(['visit_type' => 'injury', 'symptoms' => ''])->assertOk();
        $this->form()->assertDontSee('Fell on the sta');
    }

    public function test_a_finished_visit_is_not_changed_while_typing(): void
    {
        $this->type(['symptoms' => 'Fever'])->assertOk();
        $this->post(route('nurse.consultation.complete', $this->visit->id), ['visit_type' => 'illness', 'symptoms' => 'Fever', 'treatment' => 'Rest'])->assertSessionHasNoErrors();
        $this->assertNull($this->visit->fresh()->draft);

        // The page only asks if the login still works.
        $this->form()->assertSee('data-login-check', false)->assertDontSee('data-autosave', false);
        $this->type(['symptoms' => 'Something else', 'allergies' => 'Eggs'])->assertOk()->assertJson(['saved' => false]);
        $this->assertSame(['Fever', null, 'None'], [ClinicRecord::sole()->symptoms, $this->visit->fresh()->draft, $this->visit->student->fresh()->allergies]);
    }

    public function test_a_visit_that_is_not_open_takes_no_notes(): void
    {
        foreach (['pending', 'approved', 'cancelled', 'no_show'] as $status) {
            $this->visit->update(['status' => $status]);
            $this->type(['symptoms' => 'Fever'])->assertStatus(409);
            $this->assertNull($this->visit->fresh()->draft);
        }
    }

    public function test_only_nurses_can_send_notes(): void
    {
        foreach ([$this->visit->student->user, User::factory()->create(['role' => 'admin'])] as $user) {
            $this->actingAs($user);
            $this->type(['symptoms' => 'x'])->assertForbidden();
        }

        // The page then keeps the text and asks to log in again.
        $this->app['auth']->forgetGuards();
        auth()->logout();
        $this->type(['symptoms' => 'x'])->assertUnauthorized();
        $this->assertNull($this->visit->fresh()->draft);
    }

    public function test_the_page_marks_notes_that_came_back_with_a_mistake_as_not_saved(): void
    {
        $page = route('nurse.consultation', $this->visit->id);

        $this->form()->assertDontSee('data-unsaved', false);
        $this->from($page)->followingRedirects()->post(route('nurse.consultation.complete', $this->visit->id), ['symptoms' => 'Only this'])
            ->assertSee('Only this')->assertSee('data-unsaved', false);
    }

    public function test_other_pages_that_were_open_too_long_do_not_show_a_bare_error(): void
    {
        // Laravel does not check the page token in the testing environment.
        $this->app['env'] = 'local';
        $form = route('nurse.walk-in.create', ['new' => 1]);
        $send = fn (array $headers = ['Sec-Fetch-Mode' => 'navigate']) => $this->from($form)->withHeaders($headers)->post(route('nurse.walk-in.store'), ['first_name' => 'Ben', 'password' => 'secret']);

        // Logged in again in another tab
        $send()->assertRedirect($form)->assertSessionHas('error')->assertSessionHasInput('first_name', 'Ben')->assertSessionMissing('_old_input.password');
        $this->assertSame(1, Student::count());

        $this->flushHeaders();
        $send(['Sec-Fetch-Mode' => 'cors'])->assertStatus(419);

        auth()->logout();
        $this->flushHeaders();
        $send()->assertRedirect(route('login'))->assertSessionHasErrors(['email' => 'This page was open for too long. Please log in again.']);
    }
}
