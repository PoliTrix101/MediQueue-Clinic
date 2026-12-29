<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Visits of past days do not stay open, and a student never has two open visits. */
class OldVisitsTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    private Student $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 12:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $this->ana = User::factory()->create(['role' => 'user'])->student()->create(['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
        foreach (['2026-03-10', '2026-03-11', '2026-03-12'] as $date) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => 'in']);
        }
    }

    private function visit(string $date, string $status, string $time = '09:00', bool $walkIn = false): Appointment
    {
        return Appointment::create(['student_id' => $this->ana->id, 'appointment_date' => $date, 'appointment_time' => $time, 'status' => $status, 'walk_in' => $walkIn]);
    }

    // Load the user again, as each real request does.
    private function visitAs(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($user->fresh());
    }

    public function test_a_request_that_nobody_answered_is_closed_the_next_day(): void
    {
        $yesterday = $this->visit('2026-03-09', 'pending');
        $old = $this->visit('2026-01-05', 'pending');
        // Its time is over, but the nurse can still move it today.
        $today = $this->visit('2026-03-10', 'pending', '08:00');

        $page = $this->visitAs($this->ana->user)->get(route('student.appointments'))->assertOk()->assertSee('did not answer this request in time')->assertSee('Why it was cancelled');
        $this->assertSame(['cancelled', 'cancelled', 'pending'], [$yesterday->fresh()->status, $old->fresh()->status, $today->fresh()->status]);
        $page->assertSee('The nurse did not answer in time. You can book a new visit.')->assertSee('2 visits');

        // The student hears it once, and nothing about what is months old.
        $this->get(route('user.dashboard'))->assertOk();
        $news = $this->ana->user->notifications()->get();
        $this->assertSame([$yesterday->id], $news->pluck('data.appointment_id')->all());
        $this->assertStringContainsString('did not answer your request for Monday, March 9', $news->first()->data['text']);
    }

    public function test_any_role_closes_old_requests_by_opening_a_page(): void
    {
        foreach (['nurse' => 'nurse.appointments', 'admin' => 'admin.dashboard'] as $role => $page) {
            $visit = $this->visit('2026-03-09', 'pending');
            $this->visitAs(User::factory()->create(['role' => $role]))->get(route($page))->assertOk();
            $this->assertSame('cancelled', $visit->fresh()->status);
        }
    }

    public function test_the_nurse_decides_about_visits_that_were_approved_or_opened(): void
    {
        $dashboard = fn () => $this->visitAs($this->nurse)->get(route('nurse.dashboard'))->assertOk();
        $boxes = fn ($page) => preg_replace('/\s+/', ' ', strip_tags(strstr(strstr($page->getContent(), '<dl class="stats">'), '</dl>', true)));

        $dashboard()->assertDontSee('still open');

        $approved = $this->visit('2026-03-09', 'approved');
        $opened = $this->visit('2026-03-04', 'in_consultation');
        $page = $dashboard()->assertSee('2 visits from past days are still open.')->assertSee(route('nurse.consultations'));
        $this->assertStringContainsString('In consultation 0', $boxes($page));
        $this->assertSame(['approved', 'in_consultation'], [$approved->fresh()->status, $opened->fresh()->status]);

        $this->get(route('nurse.consultations'))->assertOk()->assertSee(route('nurse.appointment.no-show', $approved->id))->assertSee(route('nurse.consultation', $opened->id));
        $this->post(route('nurse.appointment.no-show', $approved->id))->assertSessionHas('success');
        $dashboard()->assertSee('1 visit from a past day is still open.');
        $this->post(route('nurse.consultation.complete', $opened->id), ['visit_type' => 'illness', 'symptoms' => 'Fever', 'treatment' => 'Rest'])->assertSessionHasNoErrors();
        $dashboard()->assertDontSee('still open');

        $this->visit('2026-03-10', 'in_consultation');
        $page = $dashboard()->assertDontSee('still open');
        $this->assertStringContainsString('In consultation 1', $boxes($page));
    }

    public function test_a_missed_visit_is_not_moved_when_the_student_has_booked_again(): void
    {
        $missed = $this->visit('2026-03-10', 'approved');
        $new = $this->visit('2026-03-11', 'pending', '10:00');
        $why = 'Ana Cruz already has another visit on Wednesday, March 11 at 10:00 AM, so this one was not moved. Cancel one of the two, or mark the missed one as a no-show.';
        $move = fn (Appointment $visit) => $this->visitAs($this->nurse)->post(route('nurse.appointment.reschedule.save', $visit->id), ['appointment_date' => '2026-03-12', 'appointment_time' => '09:00']);

        $this->visitAs($this->nurse)->get(route('nurse.appointment.reschedule', $missed->id))->assertRedirect(route('nurse.appointments'))->assertSessionHas('error', $why);
        $move($missed)->assertRedirect(route('nurse.appointments'))->assertSessionHas('error', $why);
        $this->assertSame('2026-03-10', $missed->fresh()->appointment_date->toDateString());

        // The missed visit does not stand in the way of the new one.
        $this->get(route('nurse.appointment.reschedule', $new->id))->assertOk();
        $move($new)->assertSessionHas('success');
        $this->assertSame('2026-03-12', $new->fresh()->appointment_date->toDateString());

        // Without the other one, the missed visit can be moved. A walk-in is no booking.
        $new->update(['status' => 'cancelled']);
        $this->visit('2026-03-10', 'in_consultation', '11:50', true);
        $move($missed)->assertSessionHas('success');
        $this->assertSame('2026-03-12', $missed->fresh()->appointment_date->toDateString());
    }
}
