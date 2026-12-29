<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The nurse fills in and corrects the course, year level and section of a student, also while somebody walks in. */
class StudentClassTest extends TestCase
{
    use RefreshDatabase;

    private const BSIT = ['course' => 'BSIT', 'year_level' => '2nd Year', 'section' => 'A'];

    private const NONE = ['course' => null, 'year_level' => null, 'section' => null];

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $this->actingAs($this->nurse);
    }

    // Somebody with an account
    private function person(array $values = []): Student
    {
        $user = User::factory()->create(['role' => isset($values['position']) ? 'staff' : 'user']);

        return Student::create($values + ['user_id' => $user->id, 'student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
    }

    private function classOf(Student $student): array
    {
        return $student->fresh()->only(['course', 'year_level', 'section']);
    }

    private function walkIn(array $values)
    {
        return $this->post(route('nurse.walk-in.store'), $values + ['visit_type' => 'illness']);
    }

    // Somebody without an account
    private function newPerson(array $values = [])
    {
        return $this->walkIn($values + ['first_name' => 'Ben', 'last_name' => 'Reyes', 'student_id' => '2026-009']);
    }

    // Which of the three boxes a page has
    private function boxes(string $page): array
    {
        preg_match_all('/name="(course|year_level|section)"/', $this->get($page)->assertOk()->getContent(), $found);

        return $found[1];
    }

    public function test_the_nurse_adds_corrects_and_removes_the_class(): void
    {
        $ana = $this->person();
        $record = ClinicRecord::create(['student_id' => $ana->id, 'nurse_id' => $this->nurse->id, 'visit_date' => today()]);
        $pages = [route('nurse.students.show', $ana), route('nurse.clinic.records.show', $record->id)];
        $save = fn (array $class, string $from) => $this->from($from)->put(route('nurse.students.class', $ana), $class);

        // The nurse stays on the page where the button was.
        foreach ($pages as $i => $page) {
            $class = [self::BSIT, ['course' => 'BSHM', 'year_level' => '3rd Year', 'section' => 'B']][$i];
            $this->assertSame(['course', 'year_level', 'section'], $this->boxes($page));
            $save($class, $page)->assertRedirect($page)->assertSessionHas('success', 'The class of Ana Cruz was saved.');
            $this->assertSame($class, $this->classOf($ana));
        }
        $this->get(route('nurse.clinic.records', ['course' => 'BSHM', 'year' => '3rd Year', 'section' => 'B']))->assertSee('Ana Cruz');

        $save(['course' => str_repeat('x', 101), 'year_level' => str_repeat('x', 51), 'section' => str_repeat('x', 51)], $pages[0])
            ->assertSessionHasErrors(['course', 'year_level', 'section']);

        // Nothing else about the student can be changed this way.
        $save(['section' => 'C', 'first_name' => 'X', 'student_id' => 'X', 'position' => 'Janitor'], $pages[0]);
        $this->assertSame(['Ana', 'S-1', null, 'BSHM', 'C'], array_values($ana->fresh()->only(['first_name', 'student_id', 'position', 'course', 'section'])));

        $save(['course' => 'BSHM', 'year_level' => '', 'section' => ''], $pages[0])->assertSessionHasNoErrors();
        $this->assertSame(['course' => 'BSHM', 'year_level' => null, 'section' => null], $this->classOf($ana));
    }

    public function test_the_boxes_suggest_what_other_students_have(): void
    {
        $this->person(['student_id' => 'S-2', 'first_name' => 'Bea', ...self::BSIT]);

        $this->get(route('nurse.students.show', $this->person()))->assertOk()
            ->assertSee('list="course-choices"', false)
            ->assertSeeInOrder(['<datalist id="course-choices">', '<option value="BSIT">', '<datalist id="year_level-choices">', '<option value="2nd Year">', '<datalist id="section-choices">', '<option value="A">'], false);
    }

    public function test_staff_have_no_class(): void
    {
        $fidel = $this->person(['position' => 'Janitor']);
        $record = ClinicRecord::create(['student_id' => $fidel->id, 'nurse_id' => $this->nurse->id, 'visit_date' => today()]);

        foreach ([route('nurse.students.show', $fidel), route('nurse.clinic.records.show', $record->id), route('nurse.walk-in.create', ['student' => $fidel->id])] as $page) {
            $this->assertSame([], $this->boxes($page));
        }
        $this->put(route('nurse.students.class', $fidel), self::BSIT)->assertNotFound();
        $this->walkIn(['student' => $fidel->id] + self::BSIT)->assertSessionHasNoErrors();
        $this->assertSame(self::NONE, $this->classOf($fidel));
    }

    public function test_only_nurses_can_change_the_class(): void
    {
        $ana = $this->person(self::BSIT);

        foreach ([$ana->user, User::factory()->create(['role' => 'admin'])] as $user) {
            $this->actingAs($user)->put(route('nurse.students.class', $ana), ['section' => 'B'])->assertForbidden();
        }
        $this->assertSame(self::BSIT, $this->classOf($ana));
    }

    public function test_the_walk_in_form_asks_a_student_only_for_what_is_missing(): void
    {
        $ana = $this->person(['course' => 'BSIT']);
        $form = route('nurse.walk-in.create', ['student' => $ana->id]);

        $this->assertSame(['year_level', 'section'], $this->boxes($form));
        $this->walkIn(['student' => $ana->id, 'section' => str_repeat('x', 51)])->assertSessionHasErrors('section');
        $this->assertSame(0, Appointment::count());

        // It may all stay empty, because an emergency cannot wait for it.
        $this->walkIn(['student' => $ana->id, 'year_level' => '', 'section' => ''])->assertSessionHasNoErrors();
        $this->assertSame(['course' => 'BSIT', 'year_level' => null, 'section' => null], $this->classOf($ana));

        // What is there already is never changed here.
        $this->walkIn(['student' => $ana->id, 'course' => 'Other', 'year_level' => '2nd Year', 'section' => 'A'])->assertSessionHasNoErrors();
        $this->assertSame(self::BSIT, $this->classOf($ana));

        $this->assertSame([], $this->boxes($form));
        $this->get($form)->assertDontSee('still missing')->assertSeeInOrder(['BSIT', '2nd Year', 'Section', 'A']);
    }

    public function test_a_student_with_an_account_and_no_appointment_can_be_seen_right_away(): void
    {
        $ana = $this->person(self::BSIT);
        $this->assertSame(0, Appointment::count());

        $this->get(route('nurse.walk-in.create', ['search' => 'Ana']))->assertOk()->assertSee(route('nurse.walk-in.create', ['student' => $ana->id]));
        $this->walkIn(['student' => $ana->id])->assertRedirect(route('nurse.consultation', Appointment::sole()->id));
        $this->post(route('nurse.consultation.complete', Appointment::sole()->id), ['visit_type' => 'illness', 'symptoms' => 'Sudden fever', 'treatment' => 'Rest'])->assertSessionHasNoErrors();

        // It is one person with one profile, and the visit is in their own account.
        $this->assertSame(1, Student::count());
        $this->get(route('nurse.clinic.records'))->assertSeeInOrder(['Ana Cruz', '2nd Year · BSIT', 'Sudden fever']);
        $this->actingAs($ana->user)->get(route('student.history'))->assertOk()->assertSee('Sudden fever');
    }

    public function test_the_class_of_somebody_without_an_account_is_saved_and_can_be_corrected(): void
    {
        $this->assertSame(['course', 'year_level', 'section'], $this->boxes(route('nurse.walk-in.create', ['new' => 1])));
        $this->newPerson(self::BSIT)->assertSessionHasNoErrors();
        $ben = Student::sole();
        $this->assertSame(self::BSIT, $this->classOf($ben));

        // Their page has these boxes once, in the form with all the details.
        $this->assertSame(['course', 'year_level', 'section'], $this->boxes(route('nurse.students.show', $ben)));

        $details = ['first_name' => 'Ben', 'last_name' => 'Reyes', 'student_id' => '2026-009'];
        $this->put(route('nurse.walk-in.person', $ben), $details + ['section' => 'D'] + self::BSIT)->assertSessionHasNoErrors();
        $this->assertSame(['section' => 'D'] + self::BSIT, ['section' => $ben->fresh()->section] + $this->classOf($ben));

        $this->put(route('nurse.walk-in.person', $ben), $details + ['position' => 'Janitor'] + self::BSIT)->assertSessionHasNoErrors();
        $this->assertSame(self::NONE, $this->classOf($ben));
    }

    public function test_a_class_typed_before_choosing_a_position_is_not_saved(): void
    {
        $this->newPerson(['position' => 'Janitor'] + self::BSIT)->assertSessionHasNoErrors();

        $this->assertSame('Janitor', Student::sole()->position);
        $this->assertSame(self::NONE, $this->classOf(Student::sole()));
    }

    public function test_the_class_from_the_nurse_stays_when_the_student_signs_up_without_one(): void
    {
        $this->newPerson(self::BSIT);

        $this->actingAs(User::factory()->create(['role' => 'user', 'name' => 'Ben Reyes']))
            ->post(route('student.details.store'), ['student_id' => '2026-009', 'first_name' => 'Ben', 'last_name' => 'Reyes', 'course' => '', 'year_level' => '', 'section' => '', ...self::CONTACTS])
            ->assertSessionHasNoErrors();

        $this->assertSame(auth()->id(), Student::sole()->user_id);
        $this->assertSame(self::BSIT, $this->classOf(Student::sole()));
    }
}
