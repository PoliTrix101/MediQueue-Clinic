<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RescheduleTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);

        foreach (['2026-03-10' => 'in', '2026-03-11' => 'in', '2026-03-12' => 'out'] as $date => $status) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => $status]);
        }
    }

    private function appointment(string $time, string $status = 'pending', string $date = '2026-03-10'): Appointment
    {
        $user = User::factory()->create(['role' => 'user']);
        $student = Student::create(['user_id' => $user->id, 'student_id' => 'S-' . $user->id, 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);

        return Appointment::create([
            'student_id' => $student->id,
            'appointment_date' => $date,
            'appointment_time' => $time,
            'status' => $status,
        ]);
    }

    private function approved(string $time, string $date = '2026-03-10'): Appointment
    {
        $appointment = $this->appointment($time, 'pending', $date);
        $this->actingAs($this->nurse)->post(route('nurse.appointment.approve', $appointment->id))->assertSessionHas('success');

        return $appointment;
    }

    private function move(Appointment $appointment, string $date, string $time, ?string $reason = null)
    {
        return $this->actingAs($this->nurse)->post(route('nurse.appointment.reschedule.save', $appointment->id), [
            'appointment_date' => $date,
            'appointment_time' => $time,
            'reschedule_reason' => $reason,
        ]);
    }

    private function when(Appointment $appointment): string
    {
        $appointment->refresh();

        return $appointment->appointment_date->toDateString() . ' ' . substr($appointment->appointment_time, 0, 5);
    }

    public function test_nurse_moves_a_visit_and_the_student_sees_why(): void
    {
        $appointment = $this->appointment('09:00');

        $this->actingAs($this->nurse)->get(route('nurse.appointments'))->assertSee(route('nurse.appointment.reschedule', $appointment->id));
        $this->get(route('nurse.appointment.reschedule', $appointment->id))->assertOk()->assertSee('Ana Cruz');

        $this->move($appointment, '2026-03-11', '10:30', 'Emergency meeting')
            ->assertRedirect(route('nurse.appointments'))->assertSessionHas('success');

        // A pending request still needs approval, so it has no queue number yet.
        $this->assertSame('2026-03-11 10:30', $this->when($appointment));
        $this->assertSame('pending', $appointment->status);
        $this->assertNull($appointment->queueTicket);

        $this->actingAs($appointment->student->user);
        foreach (['student.appointments', 'user.dashboard'] as $page) {
            $this->get(route($page))->assertOk()->assertSee('9:00 AM')->assertSee('10:30 AM')->assertSee('Emergency meeting');
        }
    }

    public function test_queue_number_changes_only_when_the_day_changes(): void
    {
        $this->approved('08:00', '2026-03-11');
        $this->approved('08:00');
        $appointment = $this->approved('09:00');

        $this->move($appointment, '2026-03-10', '14:00')->assertSessionHas('success');
        $this->assertSame(2, $appointment->queueTicket()->sole()->queue_number);

        $this->approved('08:30', '2026-03-11');
        $this->move($appointment, '2026-03-11', '14:00')->assertSessionHas('success');
        $this->assertSame(3, $appointment->queueTicket()->sole()->queue_number);
        $this->assertSame('approved', $appointment->fresh()->status);
    }

    public function test_an_opened_consultation_goes_back_to_the_queue(): void
    {
        $appointment = $this->approved('09:00');
        $this->get(route('nurse.consultation', $appointment->id))->assertOk();
        $this->assertSame('in_consultation', $appointment->fresh()->status);

        $this->move($appointment, '2026-03-11', '09:00')->assertSessionHas('success');

        $ticket = $appointment->queueTicket()->sole();
        $this->assertSame(['approved', 'waiting', null], [$appointment->fresh()->status, $ticket->status, $ticket->called_at]);

        // Older visits were opened before queue numbers existed.
        $old = $this->appointment('10:00', 'in_consultation');
        $this->move($old, '2026-03-11', '10:00')->assertSessionHas('success');
        $this->assertSame(2, $old->queueTicket()->sole()->queue_number);
    }

    public function test_only_free_future_times_when_a_nurse_is_in_are_accepted(): void
    {
        $this->appointment('11:00', 'approved', '2026-03-11');
        $appointment = $this->appointment('09:00');

        foreach (['2026-03-09', '2026-03-12', '2026-03-13'] as $date) {
            $this->move($appointment, $date, '09:00')->assertSessionHasErrors('appointment_date');
        }
        foreach (['11:00', '12:00', '09:10'] as $time) {
            $this->move($appointment, '2026-03-11', $time)->assertSessionHasErrors('appointment_time');
        }

        $this->travelTo('2026-03-10 09:30:00');
        $this->move($appointment, '2026-03-10', '08:00')->assertSessionHasErrors('appointment_time');

        $this->assertSame('2026-03-10 09:00', $this->when($appointment));
    }

    public function test_finished_visits_and_other_roles_are_refused(): void
    {
        foreach (['completed', 'cancelled'] as $status) {
            $appointment = $this->appointment('09:00', $status);
            $this->actingAs($this->nurse)->get(route('nurse.appointment.reschedule', $appointment->id))->assertSessionHas('error');
            $this->move($appointment, '2026-03-11', '09:00')->assertSessionHas('error');
            $this->assertSame('2026-03-10 09:00', $this->when($appointment));
        }

        $pending = $this->appointment('10:00');
        $this->actingAs($pending->student->user);
        $this->get(route('nurse.appointment.reschedule', $pending->id))->assertForbidden();
        $this->post(route('nurse.appointment.reschedule.save', $pending->id))->assertForbidden();
    }
}
