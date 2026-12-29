<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\LibraryMedicine;
use App\Models\LibraryMiss;
use App\Models\LibraryScore;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** The admin's dashboard with its graphs, and the lists of users, students and game medicines. */
class AdminPagesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Student $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-12-30 10:00:00'); // a Wednesday
        $this->admin = User::factory()->create(['role' => 'admin', 'name' => 'Greta Lim', 'email' => 'greta@example.com']);
        $this->ana = $this->student('Ana', 'BSIT', '3rd Year');
        $this->actingAs($this->admin);
    }

    private function student(string $name, ?string $course = null, ?string $year = null, array $more = []): Student
    {
        $user = User::factory()->create(['role' => isset($more['position']) ? 'staff' : 'user', 'name' => "{$name} Cruz", 'email' => strtolower($name) . '@example.com']);

        return $user->student()->create($more + ['student_id' => "ID-{$name}", 'first_name' => $name, 'last_name' => 'Cruz', 'course' => $course, 'year_level' => $year] + self::CONTACTS);
    }

    private function visit(string $date, string $status = 'completed', bool $walkIn = false): void
    {
        (new Appointment)->forceFill(['student_id' => $this->ana->id, 'appointment_date' => $date, 'appointment_time' => '09:00', 'reason' => 'Dysmenorrhea', 'status' => $status, 'walk_in' => $walkIn])->save();
    }

    public function test_the_graphs_count_the_appointments_of_one_year(): void
    {
        foreach ([['2026-09-07'], ['2026-09-07'], ['2026-09-08', 'cancelled'], ['2026-09-12', 'completed', true], ['2026-12-28', 'no_show'], ['2027-01-04', 'approved'], ['2025-03-03']] as $visit) {
            $this->visit(...$visit);
        }

        $page = $this->get(route('admin.dashboard'))->assertOk()
            ->assertSee('5 in 2026')
            ->assertSee('September: 4 appointments')
            ->assertSee('January: 0 appointments')
            ->assertSee(route('admin.dashboard', ['year' => 2027]))
            // The admin sees how many there were, and not who came or why.
            ->assertDontSee('Ana Cruz')->assertDontSee('Dysmenorrhea');

        $this->assertSame([2027, 2026, 2025], $page->viewData('years'));
        $this->assertSame([[3, 1], [0, 0], [0, 0], [1, 0]], array_column(array_slice($page->viewData('months'), 8), 'values'));
        $this->assertSame(['Pending' => 0, 'Approved' => 0, 'In consultation' => 0, 'Completed' => 3, 'Cancelled' => 1, 'No-show' => 1], array_column($page->viewData('statuses'), 'value', 'label'));
        // Saturday is only there because of the walk-in.
        $this->assertSame(['Monday' => 3, 'Tuesday' => 1, 'Wednesday' => 0, 'Thursday' => 0, 'Friday' => 0, 'Saturday' => 1], array_column($page->viewData('weekdays'), 'value', 'label'));

        $this->assertSame(1, $this->get(route('admin.dashboard', ['year' => 2025]))->assertOk()->assertSee('1 in 2025')->viewData('totalVisits'));
        // A year without any appointment, or no year at all, shows this year.
        foreach (['1999', 'abc'] as $wrong) {
            $this->assertSame(2026, $this->get(route('admin.dashboard', ['year' => $wrong]))->assertOk()->viewData('year'));
        }
    }

    public function test_the_dashboard_works_without_any_appointment(): void
    {
        $this->get(route('admin.dashboard'))->assertOk()->assertSee('No appointments in 2026')->assertDontSee('Busiest days of the week');
    }

    public function test_the_lines_behind_the_bars_have_round_numbers(): void
    {
        foreach ([1 => [0, 1], 4 => [0, 1, 2, 3, 4], 7 => [0, 2, 4, 6, 8], 14 => [0, 5, 10, 15], 230 => [0, 100, 200, 300], 4000 => [0, 1000, 2000, 3000, 4000]] as $highest => $lines) {
            $html = (string) $this->blade('<x-graph-columns :columns="$columns" :series="[\'Booked\']" name="Month" unit="visit" />', ['columns' => [['label' => 'June', 'values' => [$highest]], ['label' => 'July', 'values' => [0]]]]);
            preg_match_all('~<li style="bottom: [\d.]+%"><span>([\d,]+)</span>~', $html, $found);
            $this->assertSame($lines, array_map(fn ($line) => (int) str_replace(',', '', $line), $found[1]), "highest bar: {$highest}");
        }
    }

    public function test_small_courses_are_counted_together(): void
    {
        $this->student('Ben', ' bsit ');
        $this->student('Carla');
        $this->student('Dino', 'BSIT', null, ['position' => 'Janitor']);
        Student::create(['student_id' => 'no-account', 'first_name' => 'Walk', 'last_name' => 'In', 'course' => 'BSIT']);
        foreach (range(1, 7) as $i) {
            $this->student("Extra{$i}", "Course {$i}");
        }

        $rows = $this->get(route('admin.dashboard'))->viewData('courses');
        $this->assertSame(['BSIT', 2, 1], [$rows[0]['label'], $rows[0]['value'], $rows[1]['value']]);
        $this->assertSame(['Other courses' => 2, 'No course written yet' => 1], array_column(array_slice($rows, 6), 'value', 'label'));
        $this->assertSame(10, array_sum(array_column($rows, 'value')));

        // The bar opens the list of the same students.
        $this->assertSame(2, $this->get($rows[0]['href'])->assertOk()->viewData('students')->total());
    }

    public function test_users_can_be_searched_on_all_pages_and_split_by_role(): void
    {
        $this->student('Dino', null, null, ['position' => 'Janitor', 'student_id' => 'EMP-7']);
        User::factory()->create(['role' => 'nurse', 'name' => 'Nina Cruz', 'must_change_password' => true]);
        foreach (range(1, 15) as $i) {
            $this->student("Extra{$i}");
        }
        $names = fn (array $query) => $this->get(route('admin.users.index', $query))->assertOk()->viewData('users')->pluck('name')->sort()->values()->all();

        $this->assertSame(['Ana Cruz'], $names(['search' => 'cruz ANA']));
        $this->assertSame(['Ana Cruz'], $names(['search' => 'ana@example']));
        $this->assertSame(['Dino Cruz'], $names(['search' => 'EMP-7']));
        $this->assertSame(['Nina Cruz'], $names(['role' => 'nurse']));
        $this->assertSame(['Greta Lim'], $names(['role' => 'admin']));
        $this->assertSame([], $names(['role' => 'admin', 'search' => 'Cruz']));

        $page = $this->get(route('admin.users.index', ['search' => 'Cruz', 'role' => 'user']))
            ->assertSee('16 students for')
            ->assertSee(e(route('admin.users.index', ['role' => 'nurse', 'search' => 'Cruz'])), false);
        $this->assertSame(['nurse' => 1, 'staff' => 1, 'user' => 16], collect($page->viewData('counts'))->map(fn ($count) => (int) $count)->sortKeys()->all());
        $this->assertStringContainsString('role=user', $page->viewData('users')->nextPageUrl());

        $this->get(route('admin.users.index', ['role' => 'nurse']))->assertSee('Temporary password')->assertSee(route('admin.nurses.create'));
        $this->get(route('admin.users.index', ['role' => 'boss']))->assertOk()->assertSee('Greta Lim'); // no such role: everyone
    }

    public function test_students_are_split_by_year_level(): void
    {
        $this->student('Ben', 'BSIT', '3rd year', ['section' => 'Rizal']);
        $this->student('Carla', 'BSHM', '1st Year');
        $this->student('Elena');

        $page = $this->get(route('admin.students.index', ['course' => 'bsit']))->assertOk()
            ->assertSee(e(route('admin.students.index', ['year' => '1st Year', 'course' => 'bsit'])), false);
        $this->assertSame(['3rd year' => 2], $page->viewData('counts')->all());

        $this->get(route('admin.students.index', ['year' => '3rd Year', 'section' => 'Rizal']))->assertOk()
            ->assertSee('Ben Cruz')->assertDontSee('Ana Cruz')
            ->assertSee('1 student for')
            ->assertSee('aria-label="Remove the filter Section Rizal"', false);
        $this->get(route('admin.students.index'))->assertSeeInOrder(['Elena Cruz', 'No course or year yet']);
    }

    public function test_a_photo_whose_file_is_gone_shows_the_first_letters(): void
    {
        Storage::fake('public')->put('profile-photos/ana.jpg', 'picture');
        $this->ana->forceFill(['profile_photo' => 'profile-photos/ana.jpg'])->save();
        $this->get(route('admin.students.index'))->assertSee('storage/profile-photos/ana.jpg', false);

        Storage::disk('public')->delete('profile-photos/ana.jpg');
        $this->get(route('admin.students.index'))->assertDontSee('storage/profile-photos/ana.jpg', false)->assertSee('>AC</span>', false);
    }

    public function test_game_medicines_can_be_searched_and_sorted_by_misses(): void
    {
        $warfarin = LibraryMedicine::firstWhere('name', 'Warfarin');
        LibraryMiss::create(['user_id' => $this->ana->user_id, 'library_medicine_id' => $warfarin->id, 'times' => 3]);
        LibraryScore::create(['user_id' => $this->ana->user_id, 'best_score' => 880, 'best_books' => 6, 'runs' => 4, 'wins' => 1]);
        $names = fn (array $query) => $this->get(route('admin.library.index', $query))->assertOk()->viewData('medicines')->pluck('name')->all();

        $this->assertSame('Amoxicillin', $names([])[0]);
        $this->assertSame('Warfarin', $names(['sort' => 'missed'])[0]);
        $this->assertSame(['Omeprazole'], $names(['search' => 'stomach acid']));
        $this->assertSame([], $names(['search' => 'xyz']));

        $this->get(route('admin.library.index'))
            ->assertSee('Missed 3 times')->assertSee('Never missed')
            ->assertSee('25% of all runs')->assertSee('4 runs, 1 win')->assertSee('880');
        $this->get(route('admin.library.edit', $warfarin))->assertOk()->assertSee('data-preview="definition"', false);
    }

    public function test_the_admin_pages_send_the_admin_to_the_right_details(): void
    {
        $nurse = User::factory()->create(['role' => 'nurse']);

        $this->get(route('admin.users.show', $this->ana->user_id))->assertOk()->assertSee(route('admin.students.show', $this->ana))->assertDontSee('New temporary password');
        $this->get(route('admin.users.show', $nurse))->assertOk()->assertSee(route('admin.nurses.show', $nurse));
        $this->get(route('admin.users.show', User::factory()->create(['role' => 'user'])))->assertOk(); // has not written a student ID yet
    }
}
