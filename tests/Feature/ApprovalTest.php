<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\QueueTicket;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ApprovalTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
    }

    private function appointment(string $time, string $date = '2026-03-10'): Appointment
    {
        $user = User::factory()->create(['role' => 'user']);
        $student = Student::create(['user_id' => $user->id, 'student_id' => 'S-' . $user->id, 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);

        return Appointment::create([
            'student_id' => $student->id,
            'appointment_date' => $date,
            'appointment_time' => $time,
            'status' => 'pending',
        ]);
    }

    private function approve(Appointment $appointment)
    {
        return $this->actingAs($this->nurse)->post(route('nurse.appointment.approve', $appointment->id));
    }

    public function test_queue_numbers_follow_the_appointment_time_and_restart_each_day(): void
    {
        [$first, $second, $tomorrow] = [$this->appointment('09:00'), $this->appointment('08:00'), $this->appointment('08:00', '2026-03-11')];

        foreach ([$first, $second, $tomorrow] as $appointment) {
            $this->approve($appointment)->assertSessionHas('success');
            $this->assertSame('approved', $appointment->fresh()->status);
        }

        // 9:00 was approved before 8:00, but 8:00 is seen first.
        $this->assertSame([3, 1, 1], [$first->queueTicket->queue_number, $second->queueTicket->queue_number, $tomorrow->queueTicket->queue_number]);

        $this->post(route('nurse.appointment.cancel', $second->id));
        $this->assertSame('cancelled', $second->queueTicket()->first()->status);
        $last = $this->appointment('16:30');
        $this->approve($last);
        $this->assertSame(15, $last->queueTicket->queue_number);
    }

    public function test_only_current_pending_appointments_can_be_approved_and_only_by_a_nurse(): void
    {
        $past = $this->appointment('09:00', '2026-03-09');
        $this->approve($past)->assertSessionHas('error');

        $today = $this->appointment('09:00');
        $this->actingAs($today->student->user)->post(route('nurse.appointment.approve', $today->id))->assertForbidden();
        $this->assertSame(0, QueueTicket::count());

        $this->approve($today);
        $this->approve($today)->assertSessionHas('error');
        $this->assertSame(1, QueueTicket::count());
    }

    public function test_consultation_needs_approval_first(): void
    {
        $appointment = $this->appointment('09:00');

        $this->actingAs($this->nurse)->get(route('nurse.consultation', $appointment->id))->assertSessionHas('error');
        $this->post(route('nurse.consultation.complete', $appointment->id), ['symptoms' => 'Headache', 'treatment' => 'Rest'])->assertSessionHas('error');
        $this->assertSame('pending', $appointment->fresh()->status);
        $this->assertSame(0, ClinicRecord::count());

        $this->approve($appointment);
        $this->get(route('nurse.consultation', $appointment->id))->assertOk();
        $this->assertSame('in_consultation', $appointment->queueTicket()->first()->status);

        $this->post(route('nurse.consultation.complete', $appointment->id), ['symptoms' => 'Headache', 'treatment' => 'Rest'])->assertSessionHas('success');
        $ticket = $appointment->queueTicket()->first();
        $this->assertSame('completed', $ticket->status);
        $this->assertNotNull($ticket->completed_at);
    }

    public function test_student_sees_their_place_in_the_queue(): void
    {
        [$early, $mine, $otherDay] = [$this->appointment('08:00'), $this->appointment('09:00'), $this->appointment('08:00', '2026-03-11')];
        $dashboard = fn () => $this->actingAs($mine->student->user)->get(route('user.dashboard'))->assertOk();

        $dashboard()->assertSee('Given once approved');

        foreach ([$mine, $early, $otherDay] as $appointment) {
            $this->approve($appointment);
        }
        $dashboard()->assertSee('Your queue number')->assertSee('1 ahead of you');

        $this->actingAs($this->nurse)->get(route('nurse.consultation', $early->id));
        $dashboard()->assertSee('You are next')->assertSee('Now serving 1');

        $this->actingAs($this->nurse)->get(route('nurse.consultation', $mine->id));
        $dashboard()->assertSee('It is your turn');
    }

    public function test_waiting_student_is_told_when_the_clinic_is_running_late(): void
    {
        [$early, $mine, $later] = [$this->appointment('08:00'), $this->appointment('08:30'), $this->appointment('09:00')];
        $notice = 'The clinic is running late, please wait.';
        $dashboard = fn (Appointment $appointment) => $this->actingAs($appointment->student->user)->get(route('user.dashboard'))->assertOk();

        foreach ([$early, $mine, $later] as $appointment) {
            $this->approve($appointment);
        }

        $this->travelTo('2026-03-10 08:20:00');
        $this->get(route('nurse.consultation', $early->id))->assertOk();
        $dashboard($mine)->assertDontSee($notice);

        // The 8:00 visit is still going at 8:40. Only the student whose time has come is told.
        $this->travelTo('2026-03-10 08:40:00');
        $dashboard($mine)->assertSee($notice)->assertSee('Your schedule is still saved.');
        $dashboard($early)->assertDontSee($notice);
        $dashboard($later)->assertDontSee($notice);

        $this->actingAs($this->nurse)->post(route('nurse.consultation.complete', $early->id), ['symptoms' => 'Headache', 'treatment' => 'Rest'])->assertSessionHas('success');
        $dashboard($mine)->assertDontSee($notice);

        $this->actingAs($this->nurse)->get(route('nurse.consultation', $mine->id));
        $dashboard($mine)->assertSee('It is your turn')->assertDontSee($notice);
    }

    public function test_student_who_missed_their_turn_is_not_told_the_clinic_is_late(): void
    {
        [$absent, $second, $third] = [$this->appointment('08:00'), $this->appointment('08:30'), $this->appointment('09:00')];
        $notice = 'The clinic is running late, please wait.';
        $dashboard = fn (Appointment $appointment) => $this->actingAs($appointment->student->user)->get(route('user.dashboard'))->assertOk();

        foreach ([$absent, $second, $third] as $appointment) {
            $this->approve($appointment);
        }

        // The 8:00 student did not come, so the nurse sees the 8:30 student on time.
        $this->travelTo('2026-03-10 08:30:00');
        $this->get(route('nurse.consultation', $second->id))->assertOk();

        $this->travelTo('2026-03-10 09:10:00');
        $dashboard($absent)->assertSee('Now serving 2')->assertDontSee($notice);
        $dashboard($third)->assertSee($notice);

        // The 8:30 visit is still open, so the 9:00 student keeps waiting even if a later one is opened.
        $later = $this->appointment('09:30');
        $this->approve($later);
        $this->get(route('nurse.consultation', $later->id))->assertOk();
        $dashboard($third)->assertSee($notice);
    }
}
