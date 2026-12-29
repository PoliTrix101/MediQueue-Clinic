<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** My Appointments: the next visit is on a ticket, and all other visits are below it in order of date. */
class MyAppointmentsPageTest extends TestCase
{
    use RefreshDatabase;

    private Student $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 09:00:00');
        $this->ana = User::factory()->create(['role' => 'user'])->student()->create(['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
        $nurse = User::factory()->create(['role' => 'nurse']);
        foreach (['2026-03-10' => 'in', '2026-03-11' => 'in', '2026-03-12' => 'out'] as $date => $status) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $nurse->id, 'schedule_date' => $date, 'status' => $status]);
        }
    }

    private function visit(string $when, string $status, string $reason, array $more = []): Appointment
    {
        [$date, $time] = explode(' ', $when);

        return Appointment::create(['student_id' => $this->ana->id, 'appointment_date' => $date, 'appointment_time' => $time, 'status' => $status, 'reason' => $reason, ...$more]);
    }

    private function page()
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($this->ana->user->fresh())->get(route('student.appointments'))->assertOk();
    }

    // The words of one part of the page, without the tags.
    private function words($page, string $from, string $to = '</section>'): string
    {
        return preg_replace('/\s+/', ' ', strip_tags(strstr(strstr($page->getContent(), $from), $to, true)));
    }

    public function test_visits_are_in_order_of_date_and_not_of_booking(): void
    {
        $this->visit('2026-03-05 08:30', 'completed', 'Early one');
        $this->visit('2026-03-09 15:30', 'completed', 'Newest one');
        $this->visit('2026-03-05 09:00', 'cancelled', 'Later one');

        $this->page()->assertSeeInOrder(['Nothing booked yet', '3 visits', 'Newest one', 'Later one', 'Early one'])
            ->assertDontSee('No action')->assertDontSee('ticket-steps', false);
    }

    public function test_the_next_visit_is_on_the_ticket_and_not_in_the_list(): void
    {
        $this->visit('2026-03-09 15:30', 'completed', 'Old cough');
        $next = $this->visit('2026-03-11 10:00', 'pending', 'New fever');

        $page = $this->page();
        $ticket = $this->words($page, '<section class="ticket"');
        $this->assertStringContainsString('Wednesday, March 11', $ticket);
        $this->assertStringContainsString('We will tell you when the nurse approves it.', $ticket);
        $this->assertStringContainsString('Cancel visit', $ticket);
        // A student has one open booking at a time.
        $this->assertStringNotContainsString('Book a', $ticket);
        $page->assertSee(route('student.appointments.cancel', $next->id));

        $list = $this->words($page, '<section class="log"');
        $this->assertStringContainsString('Old cough', $list);
        $this->assertStringNotContainsString('New fever', $list);
    }

    public function test_the_ticket_says_how_far_the_visit_is(): void
    {
        $visit = $this->visit('2026-03-11 10:00', 'pending', 'Fever');
        $step = function () {
            preg_match('/aria-current="step"\s*>([^<]+)</', $this->page()->getContent(), $found);

            return $found[1] ?? null;
        };
        $this->assertSame('Request sent', $step());

        $visit->update(['status' => 'approved']);
        $this->assertSame('Approved', $step());
        $this->page()->assertSee('Please arrive on time.');

        // The only nurse is out on that day.
        $visit->update(['appointment_date' => '2026-03-12']);
        $this->page()->assertSee('No nurse is available on this day.')->assertDontSee('Please arrive on time.');

        // The time is over, and the student may book again.
        $visit->update(['appointment_date' => '2026-03-10', 'appointment_time' => '08:00']);
        $this->page()->assertSee('Your time is over.')->assertSee('Book a new visit')->assertDontSee(route('student.appointments.cancel', $visit->id));

        $visit->update(['status' => 'in_consultation']);
        $this->assertSame('With the nurse', $step());
        $this->page()->assertSee('It is your turn.')->assertDontSee('Book a new visit');
    }

    public function test_a_visit_that_the_nurse_never_closed_does_not_look_approved(): void
    {
        $approved = $this->visit('2026-03-06 09:00', 'approved', 'Headache');
        $this->visit('2026-03-05 09:00', 'in_consultation', 'Cut', ['walk_in' => true]);

        $page = $this->page()->assertSee('Nothing booked yet')->assertDontSee('In consultation')->assertDontSee(route('student.appointments.cancel', $approved->id));
        $this->assertSame(2, substr_count($page->getContent(), 'Not closed yet'));
        $this->assertStringNotContainsString('Approved', $this->words($page, '<section class="log"'));
    }

    public function test_messages_from_the_nurse_are_on_the_page_without_a_click(): void
    {
        $this->visit('2026-03-06 09:00', 'completed', str_repeat('Long story. ', 20), ['rescheduled_from' => '2026-03-06 08:30:00', 'reschedule_reason' => 'Emergency meeting']);
        $this->visit('2026-03-05 09:00', 'cancelled', 'Cut', ['cancel_reason' => 'The clinic was closed']);

        $list = $this->words($this->page()->assertSee('Read all'), '<section class="log"');
        foreach (['Moved from March 6, 8:30 AM', 'Emergency meeting', 'The clinic was closed'] as $text) {
            $this->assertStringContainsString($text, $list);
        }
    }
}
