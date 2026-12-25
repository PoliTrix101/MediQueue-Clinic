<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NurseStudentGroupTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->person('Ana', ['course' => 'Industrial Technology', 'year_level' => '2nd Year']);
        $this->person('Ben', ['course' => 'BS Hospitality Management', 'year_level' => '3rd Year']);
        $this->person('Fidel', ['position' => 'Janitor']);

        $this->actingAs(User::factory()->create(['role' => 'nurse']));
    }

    private function person(string $name, array $values): void
    {
        $user = User::factory()->create(['role' => isset($values['position']) ? 'staff' : 'user']);

        Student::create($values + [
            'user_id' => $user->id,
            'student_id' => "S-{$name}",
            'first_name' => $name,
            'last_name' => 'Cruz', ...self::CONTACTS,
        ]);
    }

    private function names(array $filters): array
    {
        return $this->get(route('nurse.students', $filters))->assertOk()
            ->viewData('students')->pluck('first_name')->sort()->values()->all();
    }

    public function test_the_nurse_can_show_only_students_or_only_staff(): void
    {
        $this->assertSame(['Ana', 'Ben', 'Fidel'], $this->names([]));
        $this->assertSame(['Ana', 'Ben'], $this->names(['group' => 'students']));
        $this->assertSame(['Fidel'], $this->names(['group' => 'staff']));
        $this->assertSame(['Ana', 'Ben', 'Fidel'], $this->names(['group' => 'other']));

        $this->get(route('nurse.students', ['group' => 'staff']))->assertSee('Staff list')->assertDontSee('Year level');
    }

    public function test_students_can_be_filtered_by_course_and_year(): void
    {
        $this->person('Carla', ['course' => 'Industrial Technology', 'year_level' => '3rd year']);
        $students = ['group' => 'students'];

        $this->assertSame(['Ana', 'Carla'], $this->names($students + ['course' => 'Industrial Technology']));
        $this->assertSame(['Ben', 'Carla'], $this->names($students + ['year' => '3rd Year']));
        $this->assertSame(['Carla'], $this->names($students + ['course' => 'Industrial Technology', 'year' => '3rd Year']));
        $this->assertSame(['Ana'], $this->names($students + ['course' => 'Industrial Technology', 'search' => 'Ana']));
        $this->assertSame([], $this->names($students + ['course' => 'BS Hospitality Management', 'year' => '2nd Year']));

        // Staff have no course or year, so those lists only show and work for students.
        $this->assertSame(['Fidel'], $this->names(['group' => 'staff', 'year' => '3rd Year']));
        $this->get(route('nurse.students', $students))->assertSee('All courses')->assertSee('All years');
        $this->get(route('nurse.students', ['group' => 'staff']))->assertDontSee('All courses');
    }

    public function test_a_full_name_can_be_searched_in_any_order(): void
    {
        $nurse = User::factory()->create(['role' => 'nurse']);
        Student::query()->delete();
        foreach ([['Ana', 'Cruz'], ['Ana Marie', 'Santos'], ['Ben', 'Cruz']] as $i => [$first, $last]) {
            $student = Student::create(['user_id' => User::factory()->create(['role' => 'user'])->id, 'student_id' => "N-{$i}", 'first_name' => $first, 'last_name' => $last, 'course' => 'BS Hospitality Management', 'year_level' => '3rd Year']);
            \App\Models\ClinicRecord::create(['student_id' => $student->id, 'nurse_id' => $nurse->id, 'visit_date' => today()]);
        }

        $this->actingAs($nurse);
        foreach (['Ana Cruz' => 1, 'cruz, ana' => 1, ' Ana  Marie Santos ' => 1, 'Ana' => 2, 'Cruz' => 2, 'N-2 Ben' => 1, 'Ana Reyes' => 0] as $search => $count) {
            $this->assertCount($count, $this->get(route('nurse.students', ['search' => $search]))->assertOk()->viewData('students'), $search);
            $this->assertSame($count, $this->get(route('nurse.clinic.records', ['search' => $search]))->assertOk()->viewData('records')->total(), $search);
        }
        foreach (['3rd Year', 'manage', 'Hospitality Cruz'] as $i => $search) {
            $this->assertCount([3, 3, 2][$i], $this->get(route('nurse.students', ['search' => $search]))->viewData('students'), $search);
        }
    }

    public function test_students_can_be_filtered_by_section(): void
    {
        $this->person('Carla', ['course' => 'Industrial Technology', 'year_level' => '2nd Year', 'section' => 'A']);
        $this->person('Dino', ['course' => 'Industrial Technology', 'year_level' => '2nd Year', 'section' => 'B']);
        $this->person('Elena', ['course' => 'BS Hospitality Management', 'year_level' => '3rd Year', 'section' => 'a']);
        $students = ['group' => 'students'];

        $this->assertSame(['Carla', 'Elena'], $this->names($students + ['section' => 'A']));
        $this->assertSame(['Carla'], $this->names($students + ['course' => 'Industrial Technology', 'year' => '2nd Year', 'section' => 'A']));
        $this->assertCount(2, Student::choicesFor('section'));
        $this->get(route('nurse.students', $students))->assertSee('All sections');
    }

    public function test_the_group_and_the_search_work_together(): void
    {
        $this->assertSame(['Ana'], $this->names(['group' => 'students', 'search' => 'Industrial']));
        $this->assertSame([], $this->names(['group' => 'staff', 'search' => 'Industrial']));

        $page = $this->get(route('nurse.students', ['group' => 'staff', 'search' => 'Cruz']));
        $this->assertSame(['all' => 3, 'students' => 2, 'staff' => 1], $page->viewData('counts'));
        $page->assertSee('<input type="hidden" name="group" value="staff">', false)
            ->assertSee(route('nurse.students', ['group' => 'students', 'search' => 'Cruz']));
    }
}
