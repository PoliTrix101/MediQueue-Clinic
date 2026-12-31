<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\QueueTicket;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The notice in both horror games that the real clinic needs the player. */
class ClinicTurnTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $this->user = $this->patient('S-1');
        DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => '2026-03-10', 'status' => 'in']);
    }

    private function patient(string $number, string $role = 'user'): User
    {
        $user = User::factory()->create(['role' => $role]);
        Student::create(['user_id' => $user->id, 'student_id' => $number, 'first_name' => 'Ana', 'last_name' => 'Cruz']);

        return $user;
    }

    private function visit(string $time, ?User $user = null, string $date = '2026-03-10', string $status = 'approved'): Appointment
    {
        $visit = Appointment::create([
            'student_id' => ($user ?? $this->user)->student->id, 'appointment_date' => $date, 'appointment_time' => $time,
            'reason' => 'Private stomach pain', 'status' => $status,
        ]);
        if ($status === 'approved') {
            QueueTicket::create(['appointment_id' => $visit->id, 'queue_number' => $visit->queueNumber(), 'status' => 'waiting']);
        }

        return $visit;
    }

    private function opens(Appointment $visit): void
    {
        $this->actingAs($this->nurse)->get(route('nurse.consultation', $visit->id))->assertOk();
    }

    private function notice(?User $user = null, string $at = '')
    {
        if ($at) {
            $this->travelTo("2026-03-10 {$at}");
        }

        return $this->actingAs(($user ?? $this->user)->fresh())->getJson('/clinic/turn')->assertOk()->json('notice');
    }

    public function test_guests_get_no_answer(): void
    {
        $this->getJson('/clinic/turn')->assertUnauthorized();
    }

    public function test_it_is_your_turn_when_the_nurse_opens_your_visit(): void
    {
        $mine = $this->visit('10:00');
        $other = $this->patient('S-2');
        $this->visit('13:00', $other);
        $this->assertNull($this->notice());

        $this->opens($mine); // three hours early: the nurse decides, not the clock

        $notice = $this->notice();
        $this->assertSame(['It is your turn', 5], [$notice['title'], $notice['number']]);
        $this->assertStringStartsWith("turn-{$mine->id}-", $notice['key']);
        $this->assertStringNotContainsString('stomach', json_encode($notice));
        $this->assertNull($this->notice($other)); // it is not their turn
    }

    public function test_it_ends_with_the_visit(): void
    {
        $visit = $this->visit('09:00');
        $this->opens($visit);
        $this->actingAs($this->nurse)->post(route('nurse.consultation.complete', $visit->id), ['symptoms' => 'Fever', 'treatment' => 'Rest'])->assertSessionHasNoErrors();

        $this->assertNull($this->notice());
    }

    public function test_who_is_next_is_told_half_an_hour_before(): void
    {
        $this->visit('09:00');

        $this->assertNull($this->notice(at: '08:29'));
        $notice = $this->notice(at: '08:30');
        $this->assertSame('Time to go to the clinic', $notice['title']);
        $this->assertSame('Your visit is at 9:00 AM. You are next in the queue.', $notice['text']);
    }

    public function test_the_others_are_told_ten_minutes_before(): void
    {
        $this->visit('08:30', $this->patient('S-2'));
        $this->visit('09:00');

        $this->assertNull($this->notice(at: '08:49'));
        $this->assertSame('Your visit is at 9:00 AM. One person is ahead of you.', $this->notice(at: '08:50')['text']);
    }

    public function test_a_late_clinic_still_waits_for_you_but_a_missed_visit_is_over(): void
    {
        $first = $this->visit('08:30', $this->patient('S-2'));
        $this->visit('09:00');
        $this->travelTo('2026-03-10 08:30');
        $this->opens($first);

        $this->assertStringContainsString('running late', $this->notice(at: '09:40')['text']);

        $first->update(['status' => 'completed']);
        $this->assertNull($this->notice());
    }

    public function test_a_new_visit_counts_after_a_missed_one_on_the_same_day(): void
    {
        $this->visit('08:00');
        $new = $this->visit('14:00');

        $this->assertNull($this->notice(at: '10:00'));
        $this->assertStringContainsString('2:00 PM', $this->notice(at: '13:55')['text']);
        $this->opens($new);
        $this->assertSame('It is your turn', $this->notice()['title']);
    }

    public function test_a_moved_visit_is_told_again(): void
    {
        $visit = $this->visit('09:00');
        $before = $this->notice(at: '08:45')['key'];
        $visit->update(['appointment_time' => '09:30']);

        $this->assertNotSame($before, $this->notice(at: '09:15')['key']);
    }

    public function test_nobody_is_sent_to_a_clinic_without_a_nurse(): void
    {
        $this->visit('09:00');
        DB::table('nurse_schedules')->update(['status' => 'out']);

        $this->assertNull($this->notice(at: '08:55'));
    }

    public function test_only_approved_visits_of_today_count(): void
    {
        $this->visit('09:00', status: 'pending');
        $this->visit('09:00', date: '2026-03-11');
        $this->visit('09:30', status: 'cancelled');

        $this->assertNull($this->notice(at: '08:55'));
    }

    public function test_who_is_logged_in_finds_the_game_on_the_dashboard_until_it_is_their_turn(): void
    {
        $this->user->student->update(self::CONTACTS);
        $dashboard = fn () => $this->actingAs($this->user->fresh())->get(route('user.dashboard'))->assertOk();
        $link = 'href="' . route('campus') . '"';

        $dashboard()->assertSee($link, false)->assertSee('Enter at your own risk!');
        $visit = $this->visit('09:00');
        $dashboard()->assertSee($link, false);

        $this->opens($visit);
        $dashboard()->assertSee('It is your turn')->assertDontSee($link, false);
    }

    public function test_both_games_ask_for_it_but_not_for_who_has_no_visits(): void
    {
        foreach (['/maze', '/maze/library'] as $page) {
            foreach ([$this->user, $this->patient("S{$page}", 'staff')] as $user) {
                $this->actingAs($user)->get($page)->assertOk()
                    ->assertSee('data-url="' . route('clinic.turn') . '"', false)
                    ->assertSee('It is not part of the game.');
            }
            $this->actingAs($this->nurse)->get($page)->assertOk()->assertDontSee(route('clinic.turn'), false);
        }
        $this->assertNull($this->notice($this->nurse));
        foreach (['/maze/play' => 'main', '/maze/library/play' => 'library'] as $game => $first) {
            $files = $this->actingAs($this->user)->getJson($game)->json();
            $this->assertArrayHasKey('turn', $files);
            $this->assertStringContainsString('watchTurn(', $files[$first]);
            $this->assertStringNotContainsString('your turn', $files['sanity']); // a scare must never say it
        }
    }
}
