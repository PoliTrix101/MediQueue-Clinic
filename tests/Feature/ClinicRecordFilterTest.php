<?php

namespace Tests\Feature;

use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClinicRecordFilterTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-12-29 10:00:00'); // a Tuesday

        $this->nurse = User::factory()->create(['role' => 'nurse']);

        $this->visit('Ana', '2026-12-29', 'illness', ['course' => 'BSIT', 'year_level' => '2nd Year', 'section' => 'A']);
        $this->visit('Ben', '2026-12-28', 'injury', ['course' => 'BSIT', 'year_level' => '3rd Year', 'section' => 'B']);
        $this->visit('Carla', '2026-12-01', 'illness', ['course' => 'BSHM', 'year_level' => '2nd year', 'section' => 'a ']);
        $this->visit('Dino', '2026-11-30', null, ['course' => 'BSHM', 'year_level' => '1st Year']);
        $this->visit('Fidel', '2026-10-31', 'injury', ['position' => 'Janitor']);

        $this->actingAs($this->nurse);
    }

    private function visit(string $name, string $date, ?string $type, array $person): void
    {
        $student = Student::create($person + ['student_id' => "S-{$name}", 'first_name' => $name, 'last_name' => 'Cruz']);

        ClinicRecord::create([
            'student_id' => $student->id,
            'nurse_id' => $this->nurse->id,
            'visit_date' => $date,
            'visit_type' => $type,
            'symptoms' => "Complaint of {$name}",
        ]);
    }

    private function names(array $filters): array
    {
        return $this->get(route('nurse.clinic.records', $filters))->assertOk()
            ->viewData('records')->pluck('student.first_name')->all();
    }

    public function test_the_section_of_each_student_is_on_the_page(): void
    {
        $page = $this->get(route('nurse.clinic.records'))->assertOk();

        $page->assertSeeInOrder(['Ana Cruz', 'Section', 'A', '2nd Year · BSIT', 'Complaint of Ana']);
        $page->assertSeeInOrder(['Dino Cruz', 'No section yet', '1st Year · BSHM']);
        // Staff have a position and no section.
        $page->assertSeeInOrder(['Fidel Cruz', 'Staff', 'Janitor', 'Complaint of Fidel']);
        $this->assertSame(1, substr_count($page->getContent(), 'No section yet'));
    }

    public function test_records_can_be_filtered_by_class(): void
    {
        $this->assertSame(['Ana', 'Carla'], $this->names(['section' => 'A']));
        $this->assertSame(['Ana', 'Ben'], $this->names(['course' => 'BSIT']));
        $this->assertSame(['Ana', 'Carla'], $this->names(['year' => '2nd Year']));
        $this->assertSame(['Ana'], $this->names(['course' => 'BSIT', 'year' => '2nd Year', 'section' => 'A']));
        $this->assertSame(['Carla'], $this->names(['section' => 'A', 'search' => 'Carla']));
        $this->assertSame([], $this->names(['course' => 'BSHM', 'section' => 'B']));
    }

    public function test_records_can_be_filtered_by_date(): void
    {
        $this->assertSame(['Ana'], $this->names(['when' => 'today']));
        $this->assertSame(['Ana', 'Ben'], $this->names(['when' => 'week']));
        // The first and the last day of a month count too.
        $this->assertSame(['Ana', 'Ben', 'Carla'], $this->names(['when' => '2026-12']));
        $this->assertSame(['Dino'], $this->names(['when' => '2026-11']));
        $this->assertSame(['Fidel'], $this->names(['when' => '2026-10']));

        // Anything else shows every date.
        foreach (['2026-13', 'someday'] as $when) {
            $this->assertCount(5, $this->names(['when' => $when]));
        }

        $this->assertSame(
            ['2026-12' => 'December 2026', '2026-11' => 'November 2026', '2026-10' => 'October 2026'],
            $this->get(route('nurse.clinic.records'))->viewData('months')->all()
        );
    }

    public function test_the_type_tabs_count_what_the_other_filters_leave(): void
    {
        $this->assertSame(['Ben', 'Fidel'], $this->names(['type' => 'injury']));
        $this->assertCount(5, $this->names(['type' => 'other']));

        $page = $this->get(route('nurse.clinic.records', ['type' => 'illness', 'section' => 'A']));
        $this->assertSame(['all' => 2, 'illness' => 2, 'injury' => 0], $page->viewData('counts'));

        // A tab keeps the filters, and the form keeps the tab.
        $page->assertSee(route('nurse.clinic.records', ['type' => 'injury', 'section' => 'A']))
            ->assertSee('<input type="hidden" name="type" value="illness">', false);
    }

    public function test_each_filter_can_be_taken_off(): void
    {
        $page = $this->get(route('nurse.clinic.records', ['course' => 'BSIT', 'section' => 'A']));

        $page->assertSee('Remove the filter Section A')
            ->assertSee('href="' . route('nurse.clinic.records', ['course' => 'BSIT']) . '"', false)
            ->assertSee('href="' . route('nurse.clinic.records', ['section' => 'A']) . '"', false);

        $this->get(route('nurse.clinic.records', ['course' => 'BSHM', 'section' => 'B']))->assertSee('Show all visits');
        $this->get(route('nurse.clinic.records'))->assertDontSee('Remove the filter');
    }

    public function test_the_next_page_keeps_the_filters(): void
    {
        foreach (range(1, 21) as $i) {
            $this->visit("Extra{$i}", '2026-12-20', 'illness', ['course' => 'BSCS', 'section' => 'C']);
        }

        $page = $this->get(route('nurse.clinic.records', ['section' => 'C']));
        $this->assertCount(20, $page->viewData('records'));
        $this->assertStringContainsString('section=C', $page->viewData('records')->nextPageUrl());
        $this->assertSame(['Extra1'], $this->names(['section' => 'C', 'page' => 2]));
    }
}
