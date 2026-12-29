<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\QueueTicket;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** An emergency comes in while the nurse is with a student who booked. */
class EmergencyHoldTest extends TestCase
{
    use RefreshDatabase;

    private const WAIT = 'The nurse has an emergency, please wait';

    // On the dashboard itself. The bell on the same page also keeps the older news.
    private const WAIT_NOW = self::WAIT . '.</strong>';

    private const TURN_NOW = '<span class="small">It is your turn</span>';

    private User $nurse;

    private Student $ana;

    private Appointment $visit;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 08:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
        foreach (['2026-03-10', '2026-03-11'] as $date) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => 'in']);
        }
        $this->ana = $this->student('S-1', 'Ana');
        $this->visit = $this->booked($this->ana, '08:00');
    }

    private function student(string $id, string $name): Student
    {
        return Student::create(['user_id' => User::factory()->create(['role' => 'user'])->id, 'student_id' => $id, 'first_name' => $name, 'last_name' => 'Cruz', ...self::CONTACTS]);
    }

    private function booked(Student $student, string $time): Appointment
    {
        $visit = Appointment::create(['student_id' => $student->id, 'appointment_date' => '2026-03-10', 'appointment_time' => $time, 'status' => 'approved']);
        QueueTicket::create(['appointment_id' => $visit->id, 'queue_number' => $visit->queueNumber(), 'status' => 'waiting']);

        return $visit;
    }

    private function at(string $time): static
    {
        $this->travelTo("2026-03-10 {$time}");

        return $this;
    }

    private function open(?Appointment $visit = null)
    {
        return $this->actingAs($this->nurse)->get(route('nurse.consultation', ($visit ?? $this->visit)->id))->assertOk();
    }

    private function emergency(array $notes = [], ?Appointment $visit = null)
    {
        return $this->actingAs($this->nurse)->post(route('nurse.consultation.hold', ($visit ?? $this->visit)->id), $notes);
    }

    private function dashboard(Student $student)
    {
        $this->flushSession();

        return $this->actingAs($student->user->fresh())->get(route('user.dashboard'))->assertOk();
    }

    private function news(): array
    {
        return $this->ana->user->notifications()->get()->pluck('data.event')->sort()->values()->all();
    }

    public function test_the_whole_story_of_an_emergency(): void
    {
        $bea = $this->student('S-2', 'Bea');
        $next = $this->booked($bea, '08:30');

        // 8:00 The nurse examines Ana.
        $this->open()->assertSee('Emergency');
        $this->dashboard($this->ana)->assertSee(self::TURN_NOW, false)->assertDontSee(self::WAIT_NOW, false);

        // 8:10 An emergency. Half of the form is empty, and one value is still wrong.
        $this->at('08:10:00')->emergency([
            'visit_type' => 'illness', 'time_in' => '08:00', 'symptoms' => 'Fever since last night', 'diagnosis' => 'Maybe flu',
            'treatment' => '', 'temperature' => '3', 'disposition' => ['Rest', 'For monitoring'],
        ])->assertRedirect(route('nurse.walk-in.create'))->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Ana Cruz is on hold and your notes are saved. Now find the person with the emergency.');

        $this->get(route('nurse.walk-in.create'))->assertSee('Ana Cruz is on hold')->assertSee('since 8:10 AM');
        $this->assertSame(0, ClinicRecord::count()); // unfinished notes are not a record

        // Ana is told, everywhere the same.
        $this->dashboard($this->ana)->assertSee(self::WAIT_NOW, false)->assertSee('On hold, please wait')->assertDontSee(self::TURN_NOW, false)->assertDontSee('Fever');
        $this->get(route('student.appointments'))->assertSee('On hold')->assertDontSee('In consultation');
        $this->assertSame(self::WAIT, $this->getJson('/clinic/turn')->json('notice.title'));
        $this->assertSame(['called', 'held'], $this->news());

        // The emergency gets the nurse. Everybody keeps their place, and Bea hears that it is late.
        $this->actingAs($this->nurse)->post(route('nurse.walk-in.store'), ['first_name' => 'Carl', 'last_name' => 'Tan', 'student_id' => 'C-1', 'visit_type' => 'injury']);
        $carl = Appointment::where('walk_in', true)->sole();
        $this->open($carl)->assertDontSee('is on hold'); // no link that would leave these notes
        $this->at('08:35:00')->dashboard($bea)->assertSee('The clinic is running late, please wait.');
        $this->actingAs($this->nurse)->post(route('nurse.consultation.complete', $carl->id), ['visit_type' => 'injury', 'symptoms' => 'Deep cut', 'treatment' => 'Bandage']);
        $this->get(route('nurse.clinic.records'))->assertSee('Ana Cruz is on hold')->assertSee(route('nurse.consultation', $this->visit->id));
        $this->get(route('nurse.consultations'))->assertSee('On hold')->assertSee('Continue');

        // 8:40 Back to Ana, with everything as it was.
        $this->at('08:40:00')->open()->assertSee('Back to Ana.')
            ->assertSee('Fever since last night')->assertSee('Maybe flu')->assertSee('value="3"', false)->assertSee('value="08:00"', false)
            ->assertSee('value="Rest" checked', false)->assertSee('value="For monitoring" checked', false)->assertDontSee('value="Sent home" checked', false);
        $this->get(route('nurse.dashboard'))->assertDontSee('is on hold');
        $this->dashboard($this->ana)->assertSee(self::TURN_NOW, false)->assertDontSee(self::WAIT_NOW, false);
        $this->assertSame(['called', 'held', 'resumed'], $this->news());

        // The notes are still there when the page is only opened again. That is no news.
        $this->open()->assertSee('Fever since last night')->assertDontSee('Back to Ana.');
        $this->assertCount(3, $this->news());

        $this->post(route('nurse.consultation.complete', $this->visit->id), ['visit_type' => 'illness', 'time_in' => '08:00', 'symptoms' => 'Fever since last night', 'treatment' => 'Rest'])->assertSessionHasNoErrors();
        $visit = $this->visit->fresh();
        $this->assertSame(['completed', null, null, '08:00', 1], [$visit->status, $visit->held_at, $visit->draft, substr($visit->appointment_time, 0, 5), $visit->queueTicket->queue_number]);
        $this->assertSame('approved', $next->fresh()->status);
        $this->assertSame('Fever since last night', $visit->clinicRecord->symptoms);
    }

    public function test_the_game_tells_the_student_again_when_the_nurse_is_back(): void
    {
        $key = fn () => $this->actingAs($this->ana->user->fresh())->getJson('/clinic/turn')->json('notice.key');

        $this->open();
        $called = $key();
        $this->assertSame($called, $key());
        $this->at('08:10:00')->emergency();
        $held = $key();
        $this->at('08:30:00')->open();

        $this->assertCount(3, array_unique([$called, $held, $key()]));
    }

    public function test_the_notes_of_an_injury_come_back_too(): void
    {
        $this->open();
        $this->emergency(['visit_type' => 'injury', 'symptoms' => 'Fell', 'conscious_state' => 'Drowsy', 'skin' => ['Pale'], 'parents_notified' => '0']);

        $this->open()->assertSee('value="injury" checked', false)->assertSee('<option selected>Drowsy</option>', false)
            ->assertSee('value="Pale" checked', false)->assertSee('name="parents_notified" value="0" checked', false);
    }

    public function test_a_double_click_is_one_emergency(): void
    {
        $this->open();
        $this->emergency(['symptoms' => 'Fever']);
        $this->at('08:01:00')->emergency(['symptoms' => 'Fever']);

        $this->assertSame(['called', 'held'], $this->news());
        $this->assertSame('08:00', $this->visit->fresh()->held_at->format('H:i'));
    }

    public function test_an_emergency_never_stops_on_odd_values(): void
    {
        $this->open();
        $this->emergency(['symptoms' => ['a', 'b'], 'skin' => 'Pale', 'notes' => str_repeat('long ', 5000)])->assertRedirect(route('nurse.walk-in.create'));

        $this->assertSame(['visit_type', 'notes'], array_keys($this->visit->fresh()->draft));
        $this->open()->assertSee('long long');
    }

    public function test_only_an_open_visit_can_be_put_on_hold(): void
    {
        $this->emergency(['symptoms' => 'Fever'])->assertRedirect(route('nurse.walk-in.create'))->assertSessionHas('error'); // not called in yet
        $this->assertSame(['approved', null], [$this->visit->fresh()->status, $this->visit->fresh()->held_at]);

        $this->open();
        $this->post(route('nurse.consultation.complete', $this->visit->id), ['symptoms' => 'Fever', 'treatment' => 'Rest']);
        $this->open()->assertDontSee('data-send-to', false);
        $this->emergency()->assertSessionHas('error');
        $this->assertNull($this->visit->fresh()->held_at);
    }

    public function test_only_nurses_can_put_a_visit_on_hold(): void
    {
        $this->open();

        foreach ([$this->ana->user, User::factory()->create(['role' => 'admin'])] as $user) {
            $this->actingAs($user)->post(route('nurse.consultation.hold', $this->visit->id))->assertForbidden();
        }
        $this->assertNull($this->visit->fresh()->held_at);
    }

    public function test_the_nurse_can_move_the_visit_when_the_emergency_takes_too_long(): void
    {
        $this->open();
        $this->emergency(['time_in' => '08:00', 'symptoms' => 'Fever']);
        $this->post(route('nurse.appointment.reschedule.save', $this->visit->id), ['appointment_date' => '2026-03-11', 'appointment_time' => '09:00'])->assertSessionHasNoErrors();

        $this->assertSame(['approved', null, ['visit_type' => 'illness', 'symptoms' => 'Fever']], [$this->visit->fresh()->status, $this->visit->fresh()->held_at, $this->visit->fresh()->draft]);
        $this->dashboard($this->ana)->assertDontSee(self::WAIT_NOW, false)->assertSee('9:00 AM');

        // The next day the notes are there, with the new time.
        $this->travelTo('2026-03-11 09:05:00');
        $this->open()->assertSee('Fever')->assertSee('value="09:05"', false)->assertDontSee('Back to Ana.');
    }

    public function test_a_cancelled_visit_keeps_no_notes(): void
    {
        $this->open();
        $this->emergency(['symptoms' => 'Fever']);
        $this->post(route('nurse.appointment.cancel', $this->visit->id))->assertSessionHas('success');

        $this->assertSame(['cancelled', null, null], array_values($this->visit->fresh()->only(['status', 'held_at', 'draft'])));
        $this->get(route('nurse.dashboard'))->assertDontSee('is on hold');
    }

    public function test_the_notes_are_never_sent_with_the_visit(): void
    {
        $this->open();
        $this->emergency(['symptoms' => 'Fever']);

        $this->assertArrayNotHasKey('draft', $this->visit->fresh()->toArray());
    }

    public function test_the_chatbot_knows_about_the_emergency_in_every_language(): void
    {
        $this->open();
        $this->emergency();
        $this->actingAs($this->ana->user->fresh());

        foreach (['en', 'tl', 'ceb'] as $language) {
            foreach (['my_appointment' => 'appointment.on_hold', 'my_queue' => 'queue.on_hold'] as $topic => $text) {
                $answer = $this->postJson(route('student.chatbot'), ['message' => 'x', 'topic' => $topic, 'language' => $language])->assertOk()->json('text');
                $this->assertStringContainsString(trans("chatbot.{$text}", [], $language), $answer);
                $this->assertStringContainsString('emergency', $answer);
            }
        }
    }
}
