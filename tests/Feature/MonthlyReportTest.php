<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use App\Services\MonthlyReport;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The totals of one month that the nurse prints. */
class MonthlyReportTest extends TestCase
{
    use RefreshDatabase;

    private Student $ana;

    private Student $joel;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 09:00:00');
        $this->ana = Student::create(['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz']);
        $this->joel = Student::create(['student_id' => 'E-1', 'first_name' => 'Joel', 'last_name' => 'Ramos', 'position' => 'Janitor']);
        $this->actingAs(User::factory()->create(['role' => 'nurse', 'name' => 'Nina Nurse', 'nurse_position' => 'Head Nurse']));
    }

    private function record(string $date, ?string $complaint, array $values = [], array $given = [], bool $walkIn = false): ClinicRecord
    {
        $student = $values['student_id'] ?? $this->ana->id;
        $visit = Appointment::create(['student_id' => $student, 'appointment_date' => $date, 'appointment_time' => '09:00', 'status' => 'completed', 'walk_in' => $walkIn]);
        $record = ClinicRecord::create($values + ['student_id' => $student, 'appointment_id' => $visit->id, 'visit_date' => $date, 'visit_type' => 'illness', 'symptoms' => $complaint]);

        foreach ($given as $name => $quantity) {
            $record->givenItems()->create(['name' => $name, 'unit' => 'tablets', 'quantity' => $quantity]);
        }

        return $record;
    }

    private function report(string $month = '2026-02-01'): MonthlyReport
    {
        return new MonthlyReport(now()->parse($month));
    }

    public function test_the_totals_count_only_that_month(): void
    {
        $this->record('2026-01-31', 'Fever');
        $this->record('2026-02-01', 'Fever', ['disposition' => ['Sent home']], walkIn: true);
        $this->record('2026-02-14', 'Fell on the stairs', ['visit_type' => 'injury', 'referred_to' => ['EMS/Hospital'], 'student_id' => $this->joel->id]);
        $this->record('2026-02-28', 'Headache', ['visit_type' => null]);
        $this->record('2026-03-01', 'Fever');
        foreach (['2026-02-28', '2026-03-01'] as $date) {
            Appointment::create(['student_id' => $this->ana->id, 'appointment_date' => $date, 'appointment_time' => '10:00', 'status' => 'no_show']);
        }

        $this->assertSame([
            'Finished visits' => 3, 'Visits by students' => 2, 'Visits by staff' => 1, 'Illness' => 1, 'Injury' => 1, 'Illness or injury not marked' => 1,
            'Walk-in' => 1, 'Sent home' => 1, 'Sent to a hospital' => 1, 'Booked but did not come' => 1,
        ], $this->report()->totals());
        $this->assertSame(['February 1 to 28, 2026', true], [$this->report()->period(), $this->report()->isOver()]);
        $this->assertSame(['March 1 to 10, 2026', false], [$this->report('2026-03-05')->period(), $this->report('2026-03-05')->isOver()]);
    }

    public function test_complaints_in_other_words_are_counted_together(): void
    {
        foreach (['HEADACHE!', 'Sakit sa ulo, gihilantan', 'headace', 'Labad', 'Coughing and fever', 'Cuticle problem', null] as $complaint) {
            $this->record('2026-02-10', $complaint);
        }
        $this->record('2026-02-10', 'Fell on the stairs', ['visit_type' => 'injury']);

        $this->assertSame(['Headache' => 4, 'Fever' => 2, 'Flu, cough or colds' => 1, 'Injury or wound' => 1], $this->report()->complaints()->all());
        $this->assertEqualsCanonicalizing(['Cuticle problem', null], $this->report()->unsorted()->pluck('symptoms')->all());
    }

    public function test_what_was_given_is_added_up(): void
    {
        $this->record('2026-02-10', 'Fever', given: ['Paracetamol 500 mg' => 2]);
        $this->record('2026-02-11', 'Fever', ['medicine_given' => 'Own inhaler'], ['Paracetamol 500 mg' => 1, 'Loperamide 2 mg' => 1]);
        $this->record('2026-03-01', 'Fever', given: ['Paracetamol 500 mg' => 9]);

        $this->assertSame([
            ['name' => 'Paracetamol 500 mg', 'amount' => '3 tablets', 'quantity' => 3, 'visits' => 2],
            ['name' => 'Loperamide 2 mg', 'amount' => '1 tablet', 'quantity' => 1, 'visits' => 1],
        ], $this->report()->given()->all());
        $this->assertSame(1, $this->report()->typedMedicine());
    }

    public function test_the_page_has_no_names_and_opens_each_month(): void
    {
        $this->record('2026-02-10', 'Fever', given: ['Paracetamol 500 mg' => 2]);
        $this->record('2026-02-12', 'Something strange');

        $this->get(route('nurse.report', ['month' => '2026-02']))->assertOk()
            ->assertSee('February 1 to 28, 2026')->assertSee('2 tablets')->assertSee('Something strange')
            ->assertSee('Nina Nurse')->assertDontSee('Ana')->assertDontSee('not over yet');

        // This month is the first choice, also without visits. Anything else shows this month too.
        foreach ([null, '2026-13', '1999-01', ['x']] as $month) {
            $this->get(route('nurse.report', ['month' => $month]))->assertOk()
                ->assertSee('March 1 to 10, 2026')->assertSee('not over yet')->assertSee('No finished visits in this month.');
        }
    }

    public function test_only_nurses_open_it(): void
    {
        foreach (['admin', 'user', 'staff'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]))->get(route('nurse.report'))->assertForbidden();
        }
    }
}
