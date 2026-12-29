<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Visits that end without a consultation: cancelled, missed, or impossible to approve. */
class ClosedVisitTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;
    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $user = User::factory()->create(['role' => 'user']);
        $this->student = Student::create(['user_id' => $user->id, 'student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
        $this->schedule('2026-03-10', 'in');
        $this->schedule('2026-03-11', 'in');
    }

    private function schedule(string $date, string $status): void
    {
        DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => $status]);
    }

    private function appointment(string $time, string $status = 'approved', string $date = '2026-03-10'): Appointment
    {
        return Appointment::create(['student_id' => $this->student->id, 'appointment_date' => $date, 'appointment_time' => $time, 'status' => $status]);
    }

    private function nursePost(string $route, Appointment $appointment, array $data = [])
    {
        return $this->actingAs($this->nurse)->post(route($route, $appointment->id), $data);
    }

    private function book(string $date, string $time)
    {
        return $this->actingAs($this->student->user)->post(route('student.appointments.store'), ['appointment_date' => $date, 'appointment_time' => $time]);
    }

    private function dashboard()
    {
        // A new request, without the message of the page before.
        $this->flushSession();

        return $this->actingAs($this->student->user)->get(route('user.dashboard'))->assertOk();
    }

    public function test_a_visit_that_cannot_happen_is_not_approved(): void
    {
        $this->schedule('2026-03-12', 'out');
        [$over, $running, $out] = [$this->appointment('08:00', 'pending'), $this->appointment('09:30', 'pending'), $this->appointment('09:00', 'pending', '2026-03-12')];

        $this->travelTo('2026-03-10 09:40:00');
        $this->nursePost('nurse.appointment.approve', $over)->assertSessionHas('error');
        $this->nursePost('nurse.appointment.approve', $out)->assertSessionHas('error', 'No nurse is in on that day. Reschedule or cancel this appointment instead.');
        $this->assertSame(['pending', 'pending'], [$over->fresh()->status, $out->fresh()->status]);

        // Its half hour is not over yet.
        $this->nursePost('nurse.appointment.approve', $running)->assertSessionHas('success');

        $this->get(route('nurse.queue'))->assertOk()->assertDontSee(route('nurse.appointment.approve', $over->id));
    }

    public function test_the_student_sees_that_the_nurse_cancelled_and_why(): void
    {
        $appointment = $this->appointment('14:00', 'pending');
        $this->nursePost('nurse.appointment.approve', $appointment);
        $notice = 'The nurse cancelled your visit on Tuesday, March 10 at 2:00 PM.';

        $this->nursePost('nurse.appointment.cancel', $appointment, ['cancel_reason' => str_repeat('a', 256)])->assertSessionHasErrors('cancel_reason');
        $this->dashboard()->assertDontSee($notice);

        $this->nursePost('nurse.appointment.cancel', $appointment, ['cancel_reason' => 'Emergency meeting'])->assertSessionHas('success');
        $this->assertSame('cancelled', $appointment->queueTicket()->sole()->status);
        $this->dashboard()->assertSee($notice)->assertSee('Message: Emergency meeting');
        $this->get(route('student.appointments'))->assertOk()->assertSee('Emergency meeting');

        // A new visit replaces the notice.
        $this->book('2026-03-11', '09:00')->assertSessionHasNoErrors();
        $this->dashboard()->assertDontSee($notice);
    }

    public function test_the_student_can_cancel_an_approved_visit_only_before_its_time(): void
    {
        $appointment = $this->appointment('09:00', 'pending');
        $this->nursePost('nurse.appointment.approve', $appointment);
        $cancel = fn (Appointment $visit) => $this->actingAs($this->student->user)->patch(route('student.appointments.cancel', $visit->id));

        $cancel($appointment)->assertSessionHas('success');
        $this->assertSame(['cancelled', 'cancelled'], [$appointment->fresh()->status, $appointment->queueTicket()->sole()->status]);
        $this->dashboard()->assertDontSee('The nurse cancelled your visit');

        $late = $this->appointment('09:00');
        $this->travelTo('2026-03-10 09:05:00');
        $cancel($late)->assertSessionHas('error');
        $this->assertSame('approved', $late->fresh()->status);
        $this->get(route('student.appointments'))->assertDontSee(route('student.appointments.cancel', $late->id));
    }

    public function test_a_student_who_missed_a_visit_can_book_again(): void
    {
        $this->appointment('08:00');

        $this->travelTo('2026-03-10 08:20:00');
        $this->book('2026-03-11', '09:00')->assertSessionHasErrors('appointment_date');

        $this->travelTo('2026-03-10 08:31:00');
        $this->book('2026-03-11', '09:00')->assertSessionHasNoErrors();
        $this->book('2026-03-11', '10:00')->assertSessionHasErrors('appointment_date');
    }

    /** The missed one stays open until the nurse closes it, and must not hide the new one. */
    public function test_the_dashboard_shows_the_new_visit_and_not_the_missed_one(): void
    {
        $missed = $this->appointment('08:00', 'pending');
        $this->nursePost('nurse.appointment.approve', $missed);
        $this->travelTo('2026-03-10 08:40:00');
        $this->dashboard()->assertSeeInOrder(['Your next visit', '8:00 AM']); // there is no other one yet

        $new = $this->appointment('14:00', 'pending');
        $this->dashboard()->assertSeeInOrder(['Your next visit', '2:00 PM', 'Given once approved']);
        $this->nursePost('nurse.appointment.approve', $new);
        $this->nursePost('nurse.appointment.approve', $this->appointment('09:00', 'pending', '2026-03-11'));
        $this->dashboard()->assertSeeInOrder(['Your next visit', '2:00 PM', 'Your queue number', '10']);

        $this->travelTo('2026-03-10 14:00:00');
        $this->actingAs($this->nurse)->get(route('nurse.consultation', $new->id))->assertOk();
        $this->dashboard()->assertSeeInOrder(['Your next visit', '2:00 PM', 'It is your turn'])->assertDontSee('You are next');

        $this->travelTo('2026-03-10 14:50:00'); // the visit takes longer than its half hour
        $this->dashboard()->assertSee('It is your turn');
    }

    public function test_a_visit_that_waits_for_a_late_clinic_is_not_a_missed_one(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $other = Student::create(['user_id' => $user->id, 'student_id' => 'S-2', 'first_name' => 'Ben', 'last_name' => 'Cruz', ...self::CONTACTS]);
        $first = Appointment::create(['student_id' => $other->id, 'appointment_date' => '2026-03-10', 'appointment_time' => '08:00', 'status' => 'pending']);
        foreach ([$first, $this->appointment('08:30', 'pending'), $this->appointment('14:00', 'pending')] as $visit) {
            $this->nursePost('nurse.appointment.approve', $visit)->assertSessionHas('success');
        }
        $this->actingAs($this->nurse)->get(route('nurse.consultation', $first->id))->assertOk();

        $this->travelTo('2026-03-10 09:10:00');
        $this->dashboard()->assertSeeInOrder(['The clinic is running late, please wait.', 'Your next visit', '8:30 AM']);
    }

    public function test_the_nurse_marks_a_missed_visit_as_a_no_show(): void
    {
        $missed = $this->appointment('08:00', 'pending');
        $this->nursePost('nurse.appointment.approve', $missed);
        $url = route('nurse.appointment.no-show', $missed->id);

        // Not before its time, and only by a nurse.
        $this->get(route('nurse.consultations'))->assertOk()->assertDontSee($url);
        $this->nursePost('nurse.appointment.no-show', $missed)->assertSessionHas('error');
        $this->actingAs($this->student->user)->post($url)->assertForbidden();
        $this->assertSame('approved', $missed->fresh()->status);

        $this->travelTo('2026-03-10 08:15:00');
        $this->actingAs($this->nurse)->get(route('nurse.consultations'))->assertSee($url);
        $this->nursePost('nurse.appointment.no-show', $missed)->assertSessionHas('success');
        $this->assertSame(['no_show', 'cancelled'], [$missed->fresh()->status, $missed->queueTicket()->sole()->status]);

        // It is closed: no consultation, record, letter, new schedule or cancelling.
        $this->get(route('nurse.consultations'))->assertDontSee(route('nurse.consultation', $missed->id));
        $this->get(route('nurse.appointments', ['status' => 'no_show']))->assertOk()->assertSee('Ana Cruz');
        $this->get(route('nurse.consultation', $missed->id))->assertRedirect(route('nurse.appointments'));
        $this->nursePost('nurse.consultation.complete', $missed, ['symptoms' => 'x', 'treatment' => 'y'])->assertSessionHas('error');
        $this->nursePost('nurse.appointment.cancel', $missed)->assertSessionHas('error');
        $this->get(route('nurse.appointment.letter', $missed->id))->assertNotFound();
        $this->assertSame(0, ClinicRecord::count());
        $this->actingAs($this->student->user)->get(route('student.appointments'))->assertOk()->assertSee('No-show');

        // An opened visit can only be missed when its day is over.
        $opened = $this->appointment('08:00', 'in_consultation');
        $this->nursePost('nurse.appointment.no-show', $opened)->assertSessionHas('error');
        $this->travelTo('2026-03-11 08:00:00');
        $this->nursePost('nurse.appointment.no-show', $opened)->assertSessionHas('success');
    }
}
