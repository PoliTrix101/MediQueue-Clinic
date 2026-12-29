<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\DayOff;
use App\Models\Student;
use App\Models\User;
use App\Services\ClinicSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The weekly days of the nurses, the days off of the clinic, and the warnings about both. */
class ClinicScheduleTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    private Student $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-12-30 10:00:00'); // a Wednesday
        $this->nurse = User::factory()->create(['role' => 'nurse', 'name' => 'Joy Reyes']);
        $user = User::factory()->create(['role' => 'user', 'name' => 'Ana Cruz']);
        $this->ana = $user->student()->create(['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
    }

    private function weekly(array $days, ?User $nurse = null)
    {
        return $this->actingAs($nurse ?? $this->nurse)->post(route('nurse.schedule.weekly'), ['days' => $days]);
    }

    private function set(string $date, string $status, ?User $nurse = null)
    {
        return $this->actingAs($nurse ?? $this->nurse)->post(route('nurse.schedule.save'), ['schedule_date' => $date, 'status' => $status]);
    }

    private function off(string $name, string $first, ?string $last = null)
    {
        return $this->actingAs($this->nurse)->post(route('nurse.days-off.store'), ['name' => $name, 'first_date' => $first, 'last_date' => $last]);
    }

    private function book(string $date, string $time = '09:00')
    {
        return $this->actingAs($this->ana->user)->post(route('student.appointments.store'), ['appointment_date' => $date, 'appointment_time' => $time, 'reason' => 'Fever']);
    }

    private function visit(string $date, string $status = 'approved'): Appointment
    {
        return Appointment::create(['student_id' => $this->ana->id, 'appointment_date' => $date, 'appointment_time' => '09:00', 'reason' => 'Fever', 'status' => $status]);
    }

    private function openDates(): array
    {
        return app(ClinicSchedule::class)->availability()->filter->isNotEmpty()->keys()->all();
    }

    public function test_weekly_days_repeat_and_can_be_booked_thirty_days_ahead(): void
    {
        $this->weekly(['1', '3', '1'])->assertRedirect(route('nurse.schedule'))->assertSessionHas('success');
        $this->assertSame([1, 3], $this->nurse->fresh()->weekly_days);
        $this->assertSame(['2026-12-30', '2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13', '2027-01-18', '2027-01-20', '2027-01-25', '2027-01-27'], $this->openDates());

        $this->book('2027-01-05')->assertSessionHasErrors('appointment_date');  // a Tuesday
        $this->book('2027-02-01')->assertSessionHasErrors('appointment_date');  // a Monday, but too far ahead
        $this->book('2027-01-04')->assertSessionHasNoErrors();
        $this->assertSame(1, Appointment::count());

        // Time goes on, and new days open by themselves.
        $this->travelTo('2027-06-01 10:00:00');
        $this->assertSame('2027-06-02', $this->openDates()[0]);
    }

    public function test_a_changed_date_counts_more_than_the_weekly_days(): void
    {
        $this->weekly([1]);
        $this->set('2027-01-04', 'out');
        $this->set('2027-01-09', 'in'); // a Saturday

        $this->assertNotContains('2027-01-04', $this->openDates());
        $this->assertContains('2027-01-09', $this->openDates());
        $this->assertContains('2027-01-11', $this->openDates());

        // "As usual" takes the change back.
        $this->set('2027-01-04', 'weekly')->assertSessionHasNoErrors();
        $this->set('2027-01-09', 'weekly');
        $this->assertSame(0, DB::table('nurse_schedules')->count());
        $this->assertContains('2027-01-04', $this->openDates());
        $this->assertNotContains('2027-01-09', $this->openDates());
    }

    public function test_a_day_off_closes_the_clinic_for_every_nurse(): void
    {
        $other = User::factory()->create(['role' => 'nurse', 'name' => 'Ben Lim']);
        $this->weekly([1, 2, 3, 4, 5]);
        $this->set('2027-01-05', 'in', $other);
        $this->travel(5)->seconds();

        $this->off('School fair', '2027-01-04', '2027-01-06')->assertSessionHas('success', 'Day off added: School fair, Jan 4 – 6, 2027.');
        $this->assertSame([], array_intersect(['2027-01-04', '2027-01-05', '2027-01-06'], $this->openDates()));
        $this->assertContains('2027-01-07', $this->openDates());
        $this->book('2027-01-05')->assertSessionHasErrors('appointment_date');

        // Students see why, on their calendar and when they book.
        $this->get(route('student.nurse.schedule'))->assertOk()->assertSee('School fair');
        $this->get(route('student.appointments.create'))->assertOk()->assertSee('School fair');

        $this->actingAs($other)->delete(route('nurse.days-off.destroy', DayOff::first()))->assertSessionHas('success');
        $this->assertContains('2027-01-05', $this->openDates());
        $this->book('2027-01-05')->assertSessionHasNoErrors();
    }

    public function test_a_nurse_can_come_in_on_a_day_off(): void
    {
        $other = User::factory()->create(['role' => 'nurse', 'name' => 'Ben Lim']);
        $this->weekly([1, 2, 3, 4, 5]);
        $this->weekly([1, 2, 3, 4, 5], $other);
        $this->set('2027-01-04', 'in'); // before the day off was added, so it does not count
        $this->travel(5)->seconds();
        $this->off('Rizal Day', '2026-12-30', '2027-01-05');
        $this->assertSame('2027-01-06', $this->openDates()[0]);

        // Only the nurse who chose In is there on a holiday, and only on that day.
        $this->travel(5)->seconds();
        $this->set('2026-12-30', 'in')->assertSessionHasNoErrors();
        $this->set('2027-01-04', 'in');
        $this->assertSame(['2026-12-30', '2027-01-04', '2027-01-06'], array_slice($this->openDates(), 0, 3));
        $this->assertSame(['Joy Reyes'], app(ClinicSchedule::class)->availability()['2026-12-30']->all());
        $this->assertArrayNotHasKey('2026-12-30', app(ClinicSchedule::class)->closed()->all());
        $this->assertSame(['2026-12-30' => 'in', '2027-01-04' => 'in'], app(ClinicSchedule::class)->setBy($this->nurse)->all());
        $this->book('2027-01-04')->assertSessionHasNoErrors();

        // Out keeps the clinic closed, and "Day off" takes the change back.
        $this->set('2026-12-30', 'out');
        $this->assertNotContains('2026-12-30', $this->openDates());
        $this->assertSame('Rizal Day', app(ClinicSchedule::class)->closed()['2026-12-30']);
        $this->set('2026-12-30', 'weekly');
        $this->assertSame(['2027-01-04' => 'in'], app(ClinicSchedule::class)->setBy($this->nurse)->all());
        $this->assertNotContains('2026-12-30', $this->openDates());
    }

    public function test_a_day_off_needs_a_reason_and_good_dates(): void
    {
        $this->off('', '2027-01-04')->assertSessionHasErrors('name');
        $this->off('Past', '2026-12-29')->assertSessionHasErrors('first_date');
        $this->off('Backwards', '2027-01-06', '2027-01-04')->assertSessionHasErrors('last_date');
        $this->off('Far away', '2030-01-06')->assertSessionHasErrors('first_date');
        $this->off('Break', '2027-01-04', '2027-01-06')->assertSessionHasNoErrors();
        $this->off('Again', '2027-01-05')->assertSessionHasErrors(['first_date' => 'This is already a day off: Break.']);
        $this->assertSame(1, DayOff::count());

        $this->actingAs($this->ana->user)->post(route('nurse.days-off.store'), ['name' => 'No school', 'first_date' => '2027-01-08'])->assertForbidden();
        $this->post(route('nurse.schedule.weekly'), ['days' => [1]])->assertForbidden();
        $this->weekly([8])->assertSessionHasErrors('days.0');
    }

    public function test_the_usual_holidays_are_added_once(): void
    {
        $this->off('Christmas break', '2026-12-30', '2027-01-03');
        $this->actingAs($this->nurse)->post(route('nurse.days-off.holidays'))->assertSessionHas('success');

        // Rizal Day, December 31 and New Year are in the break already.
        $dates = DayOff::orderBy('first_date')->get()->mapWithKeys(fn ($day) => [$day->name => $day->first_date->toDateString()]);
        $this->assertCount(count(config('clinic.holidays')) - 3 + 1, $dates);
        $this->assertSame('2027-04-09', $dates['Day of Valor']);
        $this->assertSame('2027-08-30', $dates['National Heroes Day']); // the last Monday
        $this->assertSame('2027-12-25', $dates['Christmas Day']);

        $this->post(route('nurse.days-off.holidays'))->assertSessionHas('success', 'All of these holidays are in the list already.');
        $this->assertCount(DayOff::count(), $dates);
    }

    public function test_the_dashboard_says_when_students_cannot_book(): void
    {
        $dashboard = fn () => $this->actingAs($this->nurse)->get(route('nurse.dashboard'))->assertOk();

        $dashboard()->assertSee('Students cannot book right now.');
        $this->get(route('nurse.schedule'))->assertOk()->assertSee('Students cannot book right now.')->assertSee('Not saved yet.');

        // Only today is left, and after the last time of the day nothing is.
        $this->set('2026-12-30', 'in');
        $dashboard()->assertSee('Students can only book until Wednesday, December 30.');
        $this->travelTo('2026-12-30 16:45:00');
        $dashboard()->assertSee('Students cannot book right now.');

        $this->weekly([1, 2, 3, 4, 5]);
        $dashboard()->assertDontSee('Students cannot book')->assertDontSee('Students can only book');
        $this->get(route('nurse.schedule'))->assertDontSee('Not saved yet.')->assertSee('As usual');

        // A nurse who left does not count.
        $this->nurse->forceFill(['archived_at' => now()])->save();
        $this->assertSame([], $this->openDates());
    }

    public function test_visits_on_a_day_without_a_nurse_are_shown_to_the_nurse_and_the_student(): void
    {
        $this->weekly([1, 2, 3, 4, 5]);
        $visit = $this->visit('2027-01-04', 'pending'); // a Monday
        $alert = '1 booked visit is on a day without a nurse.';
        $dashboard = fn () => $this->actingAs($this->nurse)->get(route('nurse.dashboard'))->assertOk();
        $student = fn () => $this->actingAs($this->ana->user)->get(route('user.dashboard'))->assertOk();

        $dashboard()->assertDontSee($alert);
        $student()->assertDontSee('No nurse is available on');

        // A holiday on that day.
        $this->off('Holiday', '2027-01-04')->assertRedirect(route('nurse.schedule'));
        $dashboard()->assertSee($alert)->assertSee(route('nurse.appointments', ['date' => '2027-01-04']));
        $student()->assertSee('No nurse is available on Monday, January 4.');
        $this->actingAs($this->nurse)->post(route('nurse.appointment.approve', $visit->id))->assertSessionHas('error');
        DayOff::query()->delete();
        $dashboard()->assertDontSee($alert);

        // The nurse is no longer in on Mondays.
        $this->weekly([2, 3]);
        $dashboard()->assertSee($alert);
        $student()->assertSee('No nurse is available on Monday, January 4.');
        $this->weekly([]);
        $dashboard()->assertSee($alert);

        $visit->update(['status' => 'cancelled']);
        $dashboard()->assertDontSee($alert);
    }

    public function test_the_opening_days_in_the_texts_follow_the_weekly_days(): void
    {
        $text = fn (string $language = 'en') => app(ClinicSchedule::class)->openDaysText($language);

        $this->assertSame('Monday to Friday', $text());
        $this->weekly([1, 2, 5]);
        $this->assertSame('Monday, Tuesday and Friday', $text());
        $this->assertSame('Lunes, Martes at Biyernes', $text('tl'));
        $this->weekly([3, 4], User::factory()->create(['role' => 'nurse']));
        $this->assertSame('Lunes hangtod Biyernes', $text('ceb'));

        $this->weekly([6]);
        $this->actingAs($this->ana->user)->get(route('user.dashboard'))->assertSee('The clinic is open Wednesday, Thursday and Saturday.');
    }
}
