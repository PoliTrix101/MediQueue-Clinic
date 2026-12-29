<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Medical History: what the patient reads about their own visits, newest first. */
class MedicalHistoryPageTest extends TestCase
{
    use RefreshDatabase;

    private Student $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 09:00:00');
        $this->ana = $this->student('S-1');
    }

    private function student(string $id): Student
    {
        return User::factory()->create(['role' => 'user'])->student()->create(['student_id' => $id, 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
    }

    private function record(string $date, string $symptoms, array $more = []): ClinicRecord
    {
        return ClinicRecord::create(['student_id' => $this->ana->id, 'visit_date' => $date, 'symptoms' => $symptoms, ...$more]);
    }

    private function page()
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($this->ana->user->fresh())->get(route('student.history'))->assertOk();
    }

    public function test_visits_are_in_order_of_date_and_time(): void
    {
        $booked = Appointment::create(['student_id' => $this->ana->id, 'appointment_date' => '2026-03-05', 'appointment_time' => '08:30', 'status' => 'completed']);
        // The nurse wrote the older visit down last.
        $this->record('2026-03-09', 'Newest one');
        $this->record('2026-03-05', 'Afternoon one', ['time_in' => '13:15']);
        $this->record('2026-03-05', 'Morning one', ['appointment_id' => $booked->id]);

        $this->page()->assertSeeInOrder(['3 visits', 'Newest one', '1:15 PM', 'Afternoon one', '8:30 AM', 'Morning one']);
    }

    public function test_notes_have_plain_labels_and_empty_ones_are_left_out(): void
    {
        $this->record('2026-03-09', 'Fever', ['visit_type' => 'illness', 'assessment' => 'Flu', 'treatment' => 'Rest', 'medicine_given' => 'Paracetamol']);
        $this->page()->assertSeeInOrder(['Fever', 'Illness', 'Diagnosis', 'Flu', 'Treatment', 'Rest', 'Medicine given', 'Paracetamol'])
            ->assertDontSee('Nursing management')->assertDontSee('Notes from the nurse');

        ClinicRecord::query()->delete();
        $this->record('2026-03-08', 'Fell on the stairs', ['visit_type' => 'injury', 'assessment' => 'Small wound', 'notes' => 'Keep it dry']);
        $this->page()->assertSeeInOrder(['Fell on the stairs', 'Injury', 'Assessment', 'Small wound', 'Notes from the nurse', 'Keep it dry'])
            ->assertDontSee('Diagnosis')->assertDontSee('Treatment</dt>', false);
    }

    public function test_only_what_was_on_the_page_before_is_shown(): void
    {
        // Vital signs and the like are for the clinic. The patient has not seen them here so far.
        $this->record('2026-03-09', 'Fever', ['visit_type' => 'illness', 'temperature' => 39.4, 'accompanied_by' => 'Aunt Rosa', 'remarks' => 'Internal remark']);
        $this->page()->assertSee('Fever')->assertDontSee('39.4')->assertDontSee('Aunt Rosa')->assertDontSee('Internal remark');

        $ben = $this->student('S-2');
        ClinicRecord::create(['student_id' => $ben->id, 'visit_date' => '2026-03-09', 'symptoms' => 'Secret of Ben']);
        $this->page()->assertDontSee('Secret of Ben');
    }

    public function test_the_health_information_is_on_top_with_a_way_to_change_it(): void
    {
        $this->ana->update(['allergies' => 'Penicillin', 'health_conditions' => 'None']);
        $this->page()->assertSeeInOrder(['My health information', 'Penicillin', 'None', 'Edit', 'My medical records'])
            ->assertSee(route('student.profile') . '#allergies')->assertDontSee('Not written yet');

        // Staff do not have to give it.
        $this->ana->forceFill(['position' => 'Janitor', 'allergies' => null])->save();
        $this->page()->assertSee('Not written yet')->assertSee('No medical records yet');
    }

    public function test_a_very_long_complaint_is_cut_with_a_button_for_the_rest(): void
    {
        $this->record('2026-03-09', str_repeat('Long story. ', 30) . 'The very end.');

        $this->page()->assertSee('Read all')->assertSee('textDialog')->assertSee('The very end.');
    }
}
