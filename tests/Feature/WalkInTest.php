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

/** People who come to the clinic without booking, with or without an account. */
class WalkInTest extends TestCase
{
    use RefreshDatabase;

    private const LATE = 'The clinic is running late, please wait.';

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        $this->nurse = User::factory()->create(['role' => 'nurse']);
        foreach (['2026-03-10', '2026-03-11'] as $date) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => 'in']);
        }
    }

    private function student(string $id = 'S-1', string $first = 'Ana', array $values = []): Student
    {
        $user = User::factory()->create(['role' => isset($values['position']) ? 'staff' : 'user', 'name' => "{$first} Cruz"]);

        return Student::create($values + ['user_id' => $user->id, 'student_id' => $id, 'first_name' => $first, 'last_name' => 'Cruz', ...self::CONTACTS]);
    }

    private function at(string $time): static
    {
        $this->travelTo("2026-03-10 {$time}");

        return $this;
    }

    private function asNurse(): static
    {
        return $this->actingAs($this->nurse);
    }

    private function walkIn(?Student $student = null, array $values = [])
    {
        return $this->asNurse()->post(route('nurse.walk-in.store'), $values + ($student ? ['student' => $student->id] : [
            'first_name' => 'Ben', 'last_name' => 'Reyes', 'student_id' => '2026-009',
        ]) + ['visit_type' => 'injury', 'reason' => 'Fell on the stairs']);
    }

    private function done(Appointment $visit, array $values = [])
    {
        return $this->asNurse()->post(route('nurse.consultation.complete', $visit->id), $values + ['visit_type' => 'injury', 'symptoms' => 'Secret cut', 'treatment' => 'Cleaned'])
            ->assertSessionHasNoErrors();
    }

    private function booked(string $time, ?Student $student = null): Appointment
    {
        static $number = 100;
        $student ??= $this->student('S-' . $number++, 'Bea');
        $visit = Appointment::create(['student_id' => $student->id, 'appointment_date' => '2026-03-10', 'appointment_time' => $time, 'status' => 'approved']);
        QueueTicket::create(['appointment_id' => $visit->id, 'queue_number' => $visit->queueNumber(), 'status' => 'waiting']);

        return $visit;
    }

    private function open(Appointment $visit): Appointment
    {
        $this->asNurse()->get(route('nurse.consultation', $visit->id))->assertOk();

        return $visit;
    }

    private function dashboard(Student $student)
    {
        $this->flushSession();

        return $this->actingAs($student->user->fresh())->get(route('user.dashboard'))->assertOk();
    }

    // A new account as the Google login makes it, before the student gives an ID.
    private function signUp(string $googleName, array $values = [])
    {
        $user = User::factory()->create(['role' => 'user', 'name' => $googleName]);

        return $this->actingAs($user)->post(route('student.details.store'), $values + [
            'student_id' => '2026-009', 'first_name' => 'Ben', 'last_name' => 'Reyes', 'course' => 'BSIT', ...self::CONTACTS,
        ]);
    }

    public function test_the_nurse_sees_somebody_who_did_not_book(): void
    {
        $ana = $this->student();
        $this->at('10:05:00')->asNurse();

        foreach (['nurse.dashboard', 'nurse.queue'] as $page) {
            $this->get(route($page))->assertOk()->assertSee(route('nurse.walk-in.create'));
        }
        $this->get(route('nurse.walk-in.create', ['search' => 'cruz ana']))->assertOk()->assertSee('Ana Cruz')->assertSee('student=' . $ana->id);
        $this->get(route('nurse.walk-in.create', ['student' => $ana->id]))->assertOk()->assertSee('Rosa Cruz')->assertDontSee('has a booked visit today');

        $this->walkIn($ana, ['visit_type' => ''])->assertSessionHasErrors('visit_type');
        $this->assertSame(0, Appointment::count());

        $response = $this->walkIn($ana);
        $visit = Appointment::sole();
        $response->assertRedirect(route('nurse.consultation', $visit->id));
        $this->assertSame(['in_consultation', true, '10:05:00', 'Fell on the stairs'], [$visit->status, $visit->walk_in, $visit->appointment_time, $visit->reason]);
        $this->assertSame(0, QueueTicket::count()); // no number in the queue

        // The form knows that it is an injury and when it began, also when it is opened again later.
        $this->at('10:20:00')->get(route('nurse.consultation', $visit->id))->assertOk()
            ->assertSee('value="injury" checked', false)->assertSee('value="10:05"', false)->assertSee('Walked in');
        $this->get(route('nurse.consultations'))->assertSee('Walk-in')->assertDontSee(route('nurse.appointment.no-show', $visit->id));

        $this->done($visit);
        $record = ClinicRecord::sole();
        $this->assertSame([$ana->id, $visit->id, $this->nurse->id, 'injury'], [$record->student_id, $record->appointment_id, $record->nurse_id, $record->visit_type]);
        $this->get(route('nurse.clinic.records.show', $record->id))->assertOk()->assertSee('Walk-in visit');

        $this->actingAs($ana->user)->get(route('student.history'))->assertOk()->assertSee('Walk-in visit')->assertSee('Secret cut');
        $this->get(route('student.appointments'))->assertOk()->assertSee('Walk-in visit')->assertSee(route('student.appointments.letter', $visit->id));
        $this->assertSame('Visit finished', $ana->user->notifications()->sole()->data['title']);
    }

    public function test_only_nurses_can_add_walk_ins(): void
    {
        $ana = $this->student();
        $this->get(route('nurse.walk-in.create'))->assertRedirect(route('login'));

        foreach ([$ana->user, User::factory()->create(['role' => 'admin'])] as $user) {
            $this->actingAs($user)->get(route('nurse.walk-in.create'))->assertForbidden();
            $this->post(route('nurse.walk-in.store'), ['student' => $ana->id, 'visit_type' => 'illness'])->assertForbidden();
            $this->put(route('nurse.walk-in.person', $ana), [])->assertForbidden();
        }
        $this->assertSame(0, Appointment::count());
    }

    public function test_the_letter_of_a_walk_in_has_the_real_times(): void
    {
        $ana = $this->student();
        $this->at('10:05:00')->walkIn($ana);
        $visit = Appointment::sole();
        $this->done($visit, ['time_in' => '10:07']);
        $letter = fn () => $this->get(route('nurse.appointment.letter', $visit->id))->assertOk()->assertDontSee('Secret cut')->assertDontSee('Fell on');

        $letter()->assertSee('came to the School Clinic')->assertSee('10:07 AM')->assertDontSee('had an appointment')->assertDontSee('10:37 AM');

        $this->done($visit, ['time_in' => '10:07', 'time_out' => '11:20']);
        $letter()->assertSeeInOrder(['10:07 AM', '11:20 AM']);
    }

    public function test_a_second_click_or_an_open_visit_does_not_make_two_visits(): void
    {
        $ana = $this->student();
        $this->at('10:05:00')->walkIn($ana);
        $this->walkIn($ana)->assertRedirect(route('nurse.consultation', Appointment::sole()->id));

        // It is only about today. An old visit that nobody closed does not stop a new one.
        $this->travelTo('2026-03-11 09:00:00');
        $this->walkIn($ana);
        $this->assertSame(2, Appointment::count());

        $bea = $this->student('S-2', 'Bea');
        $visit = $this->booked('14:00', $bea);
        $this->at('09:00:00')->asNurse()->get(route('nurse.walk-in.create', ['student' => $bea->id]))->assertOk()
            ->assertSee('Bea has a booked visit today at 2:00 PM.')->assertSee(route('nurse.consultation', $visit->id));
    }

    public function test_a_walk_in_takes_no_booking_time_and_blocks_no_booking(): void
    {
        $ana = $this->student();
        $this->at('10:00:00')->walkIn($ana);
        $this->travelTo('2026-03-10 09:59:00'); // the same time is still ahead for who books it

        $book = fn (Student $student, string $time) => $this->actingAs($student->user)
            ->post(route('student.appointments.store'), ['appointment_date' => '2026-03-10', 'appointment_time' => $time]);

        $book($this->student('S-2', 'Bea'), '10:00')->assertSessionHasNoErrors();
        $book($ana, '14:00')->assertSessionHasNoErrors();
        $book($ana, '15:00')->assertSessionHasErrors('appointment_date'); // one booking at a time, as before

        // Her dashboard is about what she booked.
        $this->dashboard($ana)->assertSee('2:00 PM')->assertDontSee('10:00 AM')->assertDontSee('It is your turn');
        $this->getJson('/clinic/turn')->assertOk()->assertJson(['notice' => null]);
    }

    public function test_a_walk_in_can_be_cancelled_as_a_mistake_but_not_moved(): void
    {
        $ana = $this->student();
        $this->at('10:05:00')->walkIn($ana);
        $visit = Appointment::sole();

        $this->get(route('nurse.appointments'))->assertSee('Cancel this walk-in?')->assertDontSee(route('nurse.appointment.reschedule', $visit->id));
        $this->get(route('nurse.appointment.reschedule', $visit->id))->assertSessionHas('error');
        $this->post(route('nurse.appointment.reschedule.save', $visit->id), ['appointment_date' => '2026-03-11', 'appointment_time' => '09:00'])->assertSessionHas('error');
        $this->travelTo('2026-03-11 08:00:00');
        $this->post(route('nurse.appointment.no-show', $visit->id))->assertSessionHas('error');
        $this->assertSame('in_consultation', $visit->fresh()->status);

        $this->at('10:06:00')->post(route('nurse.appointment.cancel', $visit->id))->assertSessionHas('success', 'Walk-in cancelled.');
        $this->assertSame('cancelled', $visit->fresh()->status);

        // It was about somebody else, so Ana hears nothing of it.
        $this->assertSame(0, $ana->user->notifications()->count());
        $this->dashboard($ana)->assertDontSee('The nurse cancelled your visit');
        $this->get(route('student.appointments'))->assertOk()->assertDontSee('Walk-in visit');
    }

    public function test_somebody_without_an_account_gets_a_record(): void
    {
        $this->student();
        $this->asNurse()->get(route('nurse.walk-in.create', ['search' => 'Ben Reyes']))->assertOk()->assertSee('Nobody found');
        $this->get(route('nurse.walk-in.create', ['new' => 1, 'search' => 'Ben Reyes']))->assertOk()->assertSee('value="Ben"', false)->assertSee('value="Reyes"', false);
        $this->get(route('nurse.walk-in.create', ['new' => 1, 'search' => '2026-009']))->assertOk()->assertSee('value="2026-009"', false);

        $this->walkIn(values: ['first_name' => ''])->assertSessionHasErrors('first_name');
        $this->walkIn(values: ['student_id' => 'S-1'])->assertSessionHasErrors(['student_id' => 'This ID already belongs to Ana Cruz. Check the number, or search for this person.']);
        $this->assertSame([1, 0], [Student::count(), Appointment::count()]);

        $this->walkIn()->assertSessionHasNoErrors();
        $ben = Student::firstWhere('student_id', '2026-009');
        $this->assertNull($ben->user_id);
        $visit = Appointment::sole();
        $this->get(route('nurse.consultation', $visit->id))->assertOk()->assertSee('No account yet');
        $this->done($visit);

        foreach ([route('nurse.students'), route('nurse.students.show', $ben), route('nurse.walk-in.create', ['search' => 'Ben'])] as $page) {
            $this->get($page)->assertOk()->assertSee('Ben Reyes')->assertSee('account yet');
        }
        foreach ([route('nurse.clinic.records'), route('nurse.clinic.records.show', ClinicRecord::sole()->id), route('nurse.appointments'), route('nurse.appointment.letter', $visit->id)] as $page) {
            $this->get($page)->assertOk()->assertSee('Ben Reyes');
        }

        // The admin has nothing to do with clinic visits, and only sees people with an account.
        $this->actingAs(User::factory()->create(['role' => 'admin']))->get(route('admin.students.index'))->assertOk()->assertSee('Ana Cruz')->assertDontSee('Ben Reyes');
    }

    public function test_the_record_connects_when_the_student_signs_up(): void
    {
        $this->walkIn(values: ['contact_number' => '09170000000']);
        $this->done($visit = Appointment::sole());
        $ben = Student::sole();

        $this->signUp('BEN MARCO REYES', ['first_name' => 'Ben Marco'])->assertSessionHasNoErrors()->assertRedirect(route('user.dashboard'));

        $ben = $ben->fresh();
        $this->assertSame(1, Student::count());
        $this->assertSame([auth()->id(), 'Ben Marco Reyes', 'BSIT', '09170000000'], [$ben->user_id, $ben->name, $ben->course, $ben->contact_number]);
        $this->app['auth']->forgetGuards();
        $this->actingAs($ben->user)->get(route('student.history'))->assertOk()->assertSee('Secret cut');
        $this->get(route('student.appointments.letter', $visit->id))->assertOk()->assertSee('Ben Marco Reyes');

        // The nurse cannot rewrite somebody who has an account.
        $this->asNurse()->put(route('nurse.walk-in.person', $ben), ['first_name' => 'X', 'last_name' => 'Y', 'student_id' => 'Z'])->assertNotFound();
        $this->get(route('nurse.students.show', $ben))->assertOk()->assertDontSee('Correct the details');
    }

    /** IDs are easy to know, and the person types the name on the form too. Only the name from Google counts. */
    public function test_nobody_gets_the_record_of_somebody_else(): void
    {
        $this->walkIn();
        $this->done(Appointment::sole());

        foreach (['Carl Santos', 'Ben Santos', 'Reyes', 'Benjamin Reyes'] as $googleName) {
            $page = $this->signUp($googleName)->assertSessionHasErrors('student_id');
            $this->assertNull(Student::sole()->user_id, $googleName);
            $this->assertNull(auth()->user()->student()->first());
            $this->assertSame($googleName, auth()->user()->fresh()->name);
        }

        // The answer is the same as for an ID with an account, so it does not tell who was at the clinic.
        $walkInAnswer = session('errors')->first('student_id');
        $this->student('S-1');
        $this->signUp('Carl Santos', ['student_id' => 'S-1'])->assertSessionHasErrors(['student_id' => $walkInAnswer]);
        $this->assertStringNotContainsString('visit', $walkInAnswer);
    }

    public function test_the_nurse_corrects_a_wrong_id_and_then_the_owner_can_sign_up(): void
    {
        $this->walkIn(values: ['student_id' => 'unknown 1', 'first_name' => 'Unknown', 'last_name' => 'Student']);
        $this->student('S-1');
        $ben = Student::firstWhere('student_id', 'unknown 1');
        $right = ['student_id' => '2026-009', 'first_name' => 'Ben', 'last_name' => 'Reyes'];

        $this->asNurse()->put(route('nurse.walk-in.person', $ben), ['student_id' => 'S-1'] + $right)->assertSessionHasErrors('student_id');
        $this->put(route('nurse.walk-in.person', $ben), $right)->assertSessionHasNoErrors();
        $this->put(route('nurse.walk-in.person', $ben), $right)->assertSessionHasNoErrors(); // its own ID is not taken

        $this->signUp('Ben Reyes')->assertSessionHasNoErrors();
        $this->assertSame(auth()->id(), $ben->fresh()->user_id);
    }

    public function test_the_record_of_staff_connects_when_the_admin_registers_them(): void
    {
        $this->walkIn(values: ['position' => 'Janitor']);
        $this->done($visit = Appointment::sole());
        $this->get(route('nurse.appointment.letter', $visit->id))->assertNotFound(); // staff have no classes
        $ben = Student::sole();

        // A student cannot take it, whatever the name.
        $this->signUp('Ben Reyes')->assertSessionHasErrors('student_id');

        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $register = fn (array $values) => $this->post(route('admin.registration.store'), $values + [
            'first_name' => 'Ben', 'last_name' => 'Reyes', 'position' => 'Janitor', 'student_id' => '2026-009', 'email' => 'ben@example.com', 'id_checked' => '1',
        ]);
        $this->get(route('admin.registration.create'))->assertOk()->assertDontSee('Ben Reyes');

        $register(['first_name' => 'Carl', 'last_name' => 'Santos'])->assertSessionHasErrors('student_id');
        $this->assertSame(0, User::where('email', 'ben@example.com')->count()); // no half account is left

        $register([])->assertSessionHasNoErrors();
        $this->assertSame('ben@example.com', $ben->fresh()->user->email);
    }

    public function test_a_waiting_student_is_told_that_a_walk_in_makes_the_clinic_late(): void
    {
        $first = $this->booked('10:00');
        $second = $this->booked('10:30');

        // The emergency comes in after ten, before the nurse could call the student of ten o'clock.
        $this->at('10:05:00')->walkIn($this->student());
        $emergency = Appointment::where('walk_in', true)->sole();
        $this->at('10:06:00')->dashboard($first->student)->assertSee(self::LATE)->assertSee('You are next');
        $this->dashboard($second->student)->assertDontSee(self::LATE);

        // Before, the visit of ten o'clock counted as missed from here on.
        $this->at('10:45:00');
        foreach ([$first, $second] as $visit) {
            $this->dashboard($visit->student)->assertSee(self::LATE);
            $this->assertStringContainsString('running late', $this->getJson('/clinic/turn')->json('notice.text'));
        }

        // Another emergency right after it: both still wait.
        $this->at('10:50:00')->done($emergency);
        $this->at('10:52:00')->walkIn($this->student('S-2', 'Cora'));
        $this->at('11:10:00');
        foreach ([$first, $second] as $visit) {
            $this->dashboard($visit->student)->assertSee(self::LATE);
        }

        $this->done(Appointment::where('walk_in', true)->latest('id')->first());
        $this->open($first);
        $this->dashboard($first->student)->assertSee('It is your turn')->assertDontSee(self::LATE);
        $this->dashboard($second->student)->assertSee(self::LATE);
    }

    public function test_a_walk_in_does_not_bring_back_a_missed_visit(): void
    {
        $absent = $this->booked('08:00');
        $this->at('10:05:00')->walkIn($this->student());
        $this->at('10:10:00')->dashboard($absent->student)->assertDontSee(self::LATE);
        $this->getJson('/clinic/turn')->assertJson(['notice' => null]);

        // Nor when a student with a later time was already called in.
        $missed = $this->booked('10:30');
        $later = $this->booked('11:00');
        $this->at('10:35:00')->open($later);
        $this->at('10:40:00')->dashboard($missed->student)->assertDontSee(self::LATE);
    }

    public function test_a_student_who_waited_for_a_long_visit_also_waits_for_the_walk_in_after_it(): void
    {
        $long = $this->booked('09:00');
        $mine = $this->booked('09:30');
        $this->at('09:00:00')->open($long);
        $this->at('10:15:00')->done($long);
        $this->at('10:17:00')->walkIn($this->student());

        $this->at('10:20:00')->dashboard($mine->student)->assertSee(self::LATE);
    }
}
