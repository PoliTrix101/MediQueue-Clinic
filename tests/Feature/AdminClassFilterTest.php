<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminClassFilterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->student('Ana', 'BS Hospitality Management', '2nd Year');
        $this->student('Ben', 'Industrial Technology', '3rd Year');
        $this->student('Carla', 'Industrial Technology', '3rd year');
        $this->student('Dino', 'Industrial Technology', '1st Year');
        $this->student('Elena', null, null);
        $this->student('Fidel', 'Industrial Technology', '3rd Year', 'Janitor');

        $this->actingAs(User::factory()->create(['role' => 'admin', 'name' => 'Greta']));
    }

    private function student(string $name, ?string $course, ?string $year, ?string $position = null): void
    {
        $user = User::factory()->create(['role' => $position ? 'staff' : 'user', 'name' => $name]);

        Student::create([
            'user_id' => $user->id,
            'student_id' => "S-{$name}",
            'first_name' => $name,
            'last_name' => 'Cruz', ...self::CONTACTS,
            'course' => $course,
            'year_level' => $year,
            'position' => $position,
        ]);
    }

    private function names(string $page, array $filters): array
    {
        $rows = $this->get(route("admin.{$page}.index", $filters))->assertOk()->viewData($page);

        return $rows->map(fn ($row) => $row->first_name ?? $row->name)->sort()->values()->all();
    }

    public function test_students_and_users_can_be_filtered_by_course_and_year(): void
    {
        foreach (['students', 'users'] as $page) {
            $this->assertSame(['Ben', 'Carla', 'Dino'], $this->names($page, ['course' => 'Industrial Technology']));
            $this->assertSame(['Ben', 'Carla'], $this->names($page, ['year' => '3rd Year']));
            $this->assertSame(['Dino'], $this->names($page, ['course' => 'Industrial Technology', 'year' => '1st Year']));
            $this->assertSame([], $this->names($page, ['course' => 'BS Hospitality Management', 'year' => '1st Year']));
        }

        $this->assertCount(5, $this->names('students', ['course' => '', 'year' => '']));
        $this->assertCount(7, $this->names('users', ['course' => '', 'year' => '']));
    }

    public function test_the_lists_offer_each_course_and_year_once(): void
    {
        $this->assertSame(['BS Hospitality Management', 'Industrial Technology'], Student::choicesFor('course')->all());
        $this->assertSame(['1st year', '2nd year', '3rd year'], Student::choicesFor('year_level')->map(fn ($year) => strtolower($year))->all());
    }

    public function test_the_filter_stays_on_when_going_to_the_next_page(): void
    {
        foreach (range(1, 15) as $i) {
            $this->student("Extra{$i}", 'Industrial Technology', '3rd Year');
        }

        foreach (['students', 'users'] as $page) {
            $rows = $this->get(route("admin.{$page}.index", ['year' => '3rd Year']))->viewData($page);
            $this->assertSame(17, $rows->total());
            $this->assertStringContainsString('year=3rd%20Year', $rows->nextPageUrl());
        }
    }
}
