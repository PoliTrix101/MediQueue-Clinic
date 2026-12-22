<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExcuseLetterTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 15:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse', 'name' => 'Nina Reyes']);
        $this->nurse->forceFill(['nurse_position' => 'Head Nurse'])->save();
        config(['clinic.dean' => 'Dr. Jose Lim']);
    }

    private function visit(string $status = 'completed', array $student = []): Appointment
    {
        $user = User::factory()->create(['role' => isset($student['position']) ? 'staff' : 'user']);
        $student = Student::create($student + [
            'user_id' => $user->id, 'student_id' => 'S-' . $user->id, 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS,
            'course' => 'BSIT', 'year_level' => '2nd Year',
        ]);

        return Appointment::create([
            'student_id' => $student->id,
            'appointment_date' => '2026-03-10',
            'appointment_time' => '09:00',
            'reason' => 'Private headache',
            'status' => $status,
        ]);
    }

    public function test_student_and_nurse_can_open_the_letter_from_their_pages(): void
    {
        $visit = $this->visit();
        $record = ClinicRecord::create([
            'student_id' => $visit->student_id, 'appointment_id' => $visit->id, 'nurse_id' => $this->nurse->id,
            'visit_date' => '2026-03-10', 'assessment' => 'Secret migraine',
        ]);

        $pages = [
            [$visit->student->user, 'student.appointments.letter', [route('student.appointments')]],
            [$this->nurse, 'nurse.appointment.letter', [route('nurse.appointments'), route('nurse.clinic.records.show', $record->id)]],
        ];

        foreach ($pages as [$user, $letter, $links]) {
            $this->actingAs($user);
            foreach ($links as $link) {
                $this->get($link)->assertOk()->assertSee(route($letter, $visit->id));
            }

            $this->get(route($letter, $visit->id))->assertOk()
                ->assertSee('Ana Cruz')->assertSee($visit->student->student_id)->assertSee('BSIT, 2nd Year')
                ->assertSee('Tuesday, March 10, 2026')->assertSee('9:00 AM')->assertSee('9:30 AM')
                ->assertSeeInOrder(['Nina Reyes', 'Head Nurse', 'Dr. Jose Lim', 'Dean'])
                // Teachers read the letter, so the health details stay out.
                ->assertDontSee('Private headache')->assertDontSee('Secret migraine');
        }
    }

    public function test_only_finished_visits_of_students_have_a_letter(): void
    {
        $visits = array_map(fn ($status) => $this->visit($status), ['pending', 'approved', 'in_consultation', 'cancelled']);
        $visits[] = $this->visit('completed', ['position' => 'Janitor']);

        foreach ($visits as $visit) {
            $this->actingAs($visit->student->user);
            $this->get(route('student.appointments'))->assertOk()->assertDontSee('Excuse letter');
            $this->get(route('student.appointments.letter', $visit->id))->assertNotFound();
            $this->actingAs($this->nurse)->get(route('nurse.appointment.letter', $visit->id))->assertNotFound();
        }

        $this->get(route('nurse.appointments'))->assertOk()->assertDontSee('Excuse letter');
    }

    public function test_other_people_cannot_open_the_letter(): void
    {
        $visit = $this->visit();
        $other = $this->visit()->student->user;

        $this->get(route('student.appointments.letter', $visit->id))->assertRedirect(route('login'));
        $this->actingAs($other)->get(route('student.appointments.letter', $visit->id))->assertForbidden();
        $this->get(route('nurse.appointment.letter', $visit->id))->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'admin']))->get(route('nurse.appointment.letter', $visit->id))->assertForbidden();
    }

    public function test_unknown_names_leave_a_line_to_write_on(): void
    {
        config(['clinic.dean' => null]);
        $this->nurse->forceFill(['nurse_position' => 'Clinic Nurse'])->save();

        $page = $this->actingAs($this->nurse)->get(route('nurse.appointment.letter', $this->visit()->id))
            ->assertOk()->assertSee('Head Nurse')->assertSee('Dean')->assertDontSee('Signature over printed name');

        $this->assertSame(2, substr_count($page->getContent(), 'Write the name and sign above'));
        $page->assertDontSee('Nina Reyes');
    }
}
