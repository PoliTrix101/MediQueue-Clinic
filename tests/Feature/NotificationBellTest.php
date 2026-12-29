<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The bell that tells students and staff what the nurse did with their visit, and nurses about new requests. */
class NotificationBellTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;
    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $this->user = $this->patient('user', 'S-1', self::CONTACTS);

        foreach (['2026-03-10', '2026-03-11'] as $date) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => 'in']);
        }
    }

    private function patient(string $role, string $number, array $details): User
    {
        $user = User::factory()->create(['role' => $role]);
        Student::create(['user_id' => $user->id, 'student_id' => $number, 'first_name' => 'Ana', 'last_name' => 'Cruz', ...$details]);

        return $user;
    }

    private function visit(string $time = '09:00', ?User $user = null): Appointment
    {
        return Appointment::create([
            'student_id' => ($user ?? $this->user)->student->id,
            'appointment_date' => '2026-03-10',
            'appointment_time' => $time,
            'reason' => 'Private stomach pain',
            'status' => 'pending',
        ]);
    }

    private function nursePost(string $route, Appointment $visit, array $data = [])
    {
        return $this->actingAs($this->nurse)->post(route($route, $visit->id), $data)->assertSessionHasNoErrors();
    }

    private function complete(Appointment $visit, string $treatment = 'Rest')
    {
        return $this->nursePost('nurse.consultation.complete', $visit, ['symptoms' => 'Fever', 'treatment' => $treatment]);
    }

    private function titles(?User $user = null): array
    {
        return ($user ?? $this->user)->notifications()->get()->pluck('data.title')->sort()->values()->all();
    }

    public function test_the_bell_follows_a_visit_from_approval_to_the_record(): void
    {
        $visit = $this->visit();

        $this->nursePost('nurse.appointment.approve', $visit);
        $this->assertSame(['Visit approved'], $this->titles());
        $this->actingAs($this->user)->get(route('student.notifications'))->assertOk()
            ->assertSee('Your visit is on Tuesday, March 10 at 9:00 AM. Your queue number is 3.')
            ->assertDontSee('stomach');

        // Opening the visit twice calls the student once.
        $this->actingAs($this->nurse)->get(route('nurse.consultation', $visit->id))->assertOk();
        $this->get(route('nurse.consultation', $visit->id))->assertOk();
        $this->assertSame(['It is your turn', 'Visit approved'], $this->titles());

        // A correction of the record is not news.
        $this->complete($visit)->assertSessionHas('success');
        $this->complete($visit, 'Rest and water')->assertSessionHas('success');
        $this->assertSame(['It is your turn', 'Visit approved', 'Visit finished'], $this->titles());

        $this->actingAs($this->user)->get(route('student.notifications'))->assertDontSee('Fever')->assertDontSee('stomach');
    }

    public function test_the_bell_tells_when_a_visit_moves_and_why(): void
    {
        $visit = $this->visit();
        $this->nursePost('nurse.appointment.reschedule.save', $visit, [
            'appointment_date' => '2026-03-11',
            'appointment_time' => '10:30',
            'reschedule_reason' => '<b>Emergency</b> meeting',
        ])->assertSessionHas('success');

        $this->actingAs($this->user)->get(route('student.notifications'))
            ->assertSee('Your visit is now on Wednesday, March 11 at 10:30 AM. It still needs approval.')
            ->assertSee('Message: <b>Emergency</b> meeting'); // escaped
    }

    public function test_the_bell_tells_when_a_visit_is_cancelled_or_missed(): void
    {
        $cancelled = $this->visit('09:00');
        $missed = $this->visit('08:00');
        $this->nursePost('nurse.appointment.approve', $missed);
        $this->nursePost('nurse.appointment.cancel', $cancelled, ['cancel_reason' => 'Clinic is closed']);

        // Refused, so nothing is sent.
        $this->nursePost('nurse.appointment.no-show', $missed)->assertSessionHas('error');
        $this->nursePost('nurse.appointment.cancel', $cancelled)->assertSessionHas('error');
        $this->nursePost('nurse.appointment.approve', $cancelled)->assertSessionHas('error');
        $this->assertSame(['Visit approved', 'Visit cancelled'], $this->titles());

        $this->travelTo('2026-03-10 08:15:00');
        $this->nursePost('nurse.appointment.no-show', $missed)->assertSessionHas('success');
        $this->assertSame(['Visit approved', 'Visit cancelled', 'Visit missed'], $this->titles());

        $this->actingAs($this->user)->get(route('student.notifications'))
            ->assertSee('Your visit on Tuesday, March 10 at 9:00 AM was cancelled by the nurse.')
            ->assertSee('Message: Clinic is closed');
    }

    public function test_students_are_not_told_about_their_own_cancellation(): void
    {
        $visit = $this->visit();
        $this->actingAs($this->user)->patch(route('student.appointments.cancel', $visit->id))->assertSessionHas('success');

        $this->assertSame([], $this->titles());
    }

    public function test_opening_the_bell_marks_only_the_own_notifications_as_read(): void
    {
        $staff = $this->patient('staff', 'E-1', ['position' => 'Janitor']);
        $this->nursePost('nurse.appointment.approve', $this->visit('09:00'));
        $this->nursePost('nurse.appointment.approve', $this->visit('10:00', $staff));

        foreach ([$this->user, $staff] as $person) {
            $this->actingAs($person)->get(route('user.dashboard'))->assertOk()->assertSee('aria-label="Notifications, 1 new"', false);
        }

        // The new item still stands out in the list that is opened, and no longer after that.
        $this->actingAs($staff)->post(route('student.notifications.read'))->assertOk()->assertSee('is-new', false)->assertSee('10:00 AM')->assertDontSee('9:00 AM');
        $this->get(route('student.notifications'))->assertSee('data-unread="0"', false)->assertDontSee('is-new', false);
        $this->get(route('user.dashboard'))->assertSee('aria-label="Notifications"', false);

        $this->assertSame([1, 0], [$this->user->unreadNotifications()->count(), $staff->unreadNotifications()->count()]);
    }

    public function test_nurses_are_told_about_requests_and_cancellations(): void
    {
        $gone = User::factory()->create(['role' => 'nurse', 'archived_at' => now()]);
        $this->actingAs($this->user)->post(route('student.appointments.store'), [
            'appointment_date' => '2026-03-11', 'appointment_time' => '09:00', 'reason' => 'Private stomach pain',
        ])->assertSessionHasNoErrors();
        $this->assertSame(['New visit request'], $this->titles($this->nurse));

        $this->patch(route('student.appointments.cancel', Appointment::sole()->id))->assertSessionHas('success');
        $this->assertSame(['New visit request', 'Visit cancelled'], $this->titles($this->nurse));
        $this->assertSame([[], []], [$this->titles(), $this->titles($gone)]);

        $this->actingAs($this->nurse)->get(route('nurse.queue'))->assertOk()->assertSee('aria-label="Notifications, 2 new"', false);
        $this->post(route('nurse.notifications.read'))->assertOk()
            ->assertSee('Ana Cruz asked for Wednesday, March 11 at 9:00 AM.')
            ->assertSee('Ana Cruz cancelled the visit on Wednesday, March 11 at 9:00 AM.')
            ->assertSee(route('nurse.appointments'))
            ->assertDontSee('stomach');
        $this->get(route('nurse.notifications'))->assertSee('data-unread="0"', false);
    }

    public function test_a_request_that_was_not_saved_tells_nobody(): void
    {
        $this->visit();
        $this->actingAs($this->user)->post(route('student.appointments.store'), ['appointment_date' => '2026-03-11', 'appointment_time' => '09:00'])
            ->assertSessionHasErrors('appointment_date');

        $this->assertSame([], $this->titles($this->nurse));
    }

    public function test_each_role_has_its_own_bell_and_admins_have_none(): void
    {
        $this->actingAs($this->user)->get(route('user.dashboard'))->assertSee('class="bell"', false)->assertSee('No notifications yet');
        $this->get(route('nurse.notifications'))->assertForbidden();

        $this->actingAs($this->nurse)->get(route('nurse.queue'))->assertOk()->assertSee('class="bell"', false)->assertSee('when somebody books or cancels');
        $this->get(route('student.notifications'))->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin']))->get(route('admin.users.index'))->assertOk()->assertDontSee('class="bell"', false);
        $this->post(route('student.notifications.read'))->assertForbidden();
    }
}
