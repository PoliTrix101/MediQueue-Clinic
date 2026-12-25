<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Tests\TestCase;

class ClinicWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;
    private User $studentUser;
    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 10:00:00');

        $this->nurse = User::factory()->create(['role' => 'nurse']);
        $this->studentUser = User::factory()->create(['role' => 'user']);
        $this->student = Student::create([
            'user_id' => $this->studentUser->id,
            'student_id' => 'S-1',
            'first_name' => 'Ana',
            'last_name' => 'Cruz', ...self::CONTACTS,
        ]);
    }

    private function appointment(array $values = []): Appointment
    {
        return Appointment::create($values + [
            'student_id' => $this->student->id,
            'appointment_date' => '2026-03-10',
            'appointment_time' => '14:00',
            'reason' => 'Headache',
            'status' => 'pending',
        ]);
    }

    private function complete(Appointment $appointment, string $diagnosis = 'Migraine')
    {
        return $this->actingAs($this->nurse)->post(
            route('nurse.consultation.complete', $appointment->id),
            ['symptoms' => 'Throbbing pain', 'diagnosis' => $diagnosis, 'treatment' => 'Rest', 'notes' => 'Follow up']
        );
    }

    private function schedule(string $date, string $status, ?User $nurse = null): void
    {
        DB::table('nurse_schedules')->insert([
            'nurse_id' => ($nurse ?? $this->nurse)->id,
            'schedule_date' => $date,
            'status' => $status,
        ]);
    }

    // A new student each time, because a student has one open visit at a time.
    private function book(string $date, string $time, ?User $user = null)
    {
        if (! $user) {
            $user = User::factory()->create(['role' => 'user']);
            Student::create(['user_id' => $user->id, 'student_id' => 'S-new-' . $user->id, 'first_name' => 'Ben', 'last_name' => 'Reyes', ...self::CONTACTS]);
        }

        return $this->actingAs($user)->post(
            route('student.appointments.store'),
            ['appointment_date' => $date, 'appointment_time' => $time]
        );
    }

    public function test_nurse_completes_a_consultation_and_only_nurse_and_student_see_the_record(): void
    {
        $appointment = $this->appointment(['status' => 'approved']);

        $this->actingAs($this->nurse)->get(route('nurse.consultation', $appointment->id))->assertOk();
        $this->assertSame('in_consultation', $appointment->fresh()->status);

        $this->complete($appointment)->assertRedirect(route('nurse.clinic.records'));
        $this->assertSame('completed', $appointment->fresh()->status);

        $record = ClinicRecord::sole();
        $this->assertSame($this->nurse->id, $record->nurse_id);

        $this->get(route('nurse.clinic.records', ['search' => 'Cruz']))->assertOk()->assertSee('Ana Cruz')->assertSee('Migraine');
        $this->get(route('nurse.clinic.records', ['search' => 'nobody']))->assertOk()->assertDontSee('Migraine');
        $this->get(route('nurse.clinic.records.show', $record->id))->assertOk()->assertSee('Ana Cruz')->assertSee('Migraine');
        $this->get(route('nurse.consultation', $appointment->id))->assertOk()->assertSee('Throbbing pain')->assertSee('Migraine');

        $this->actingAs($this->studentUser)->get(route('student.history'))->assertOk()->assertSee('Migraine');

        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->get('/admin/clinic-records')->assertNotFound();
        $this->get('/admin/clinic-records/' . $record->id)->assertNotFound();
        $this->get(route('nurse.clinic.records.show', $record->id))->assertForbidden();
        $this->get(route('admin.users.index'))->assertOk()->assertDontSee('Clinic Records');
    }

    public function test_illness_visit_saves_vital_signs_and_ignores_injury_fields(): void
    {
        $url = route('nurse.consultation.complete', $this->appointment(['status' => 'approved'])->id);
        $visit = [
            'visit_type' => 'illness', 'time_in' => '14:00', 'time_out' => '14:20', 'symptoms' => 'Fever', 'treatment' => 'Rest',
            'medicine_given' => 'Paracetamol', 'temperature' => '38.5', 'pulse_rate' => '90', 'respiration_rate' => '18',
            'blood_pressure' => '120/80', 'spo2' => '98', 'disposition' => ['Rest', 'Sent home'], 'accompanied_by' => 'Mother',
            'conscious_state' => 'Drowsy', 'skin' => ['Cold'],
        ];

        $this->actingAs($this->nurse)->post($url, ['blood_pressure' => 'high', 'time_out' => '13:00'] + $visit)
            ->assertSessionHasErrors(['blood_pressure', 'time_out']);
        $this->assertSame(0, ClinicRecord::count());

        $this->post($url, $visit)->assertSessionHasNoErrors();
        $record = ClinicRecord::sole();
        $this->assertSame(['Rest', 'Sent home'], $record->disposition);
        $this->assertNull($record->conscious_state);
        $this->assertNull($record->skin);

        $this->get(route('nurse.clinic.records.show', $record->id))->assertOk()
            ->assertSee('38.5 °C')->assertSee('120/80')->assertSee('Paracetamol')->assertSee('Rest, Sent home')->assertSee('2:20 PM');

        // Unticking every box clears them.
        $this->post($url, array_diff_key($visit, ['disposition' => 1]))->assertSessionHasNoErrors();
        $this->assertNull($record->fresh()->disposition);
        $this->assertNull($record->fresh()->accompanied_by);
    }

    public function test_injury_visit_saves_observations_and_ignores_illness_fields(): void
    {
        $appointment = $this->appointment(['status' => 'approved']);

        $this->actingAs($this->nurse)->post(route('nurse.consultation.complete', $appointment->id), [
            'visit_type' => 'injury', 'symptoms' => 'Fell on the stairs', 'treatment' => 'Cold pack', 'conscious_state' => 'Fully conscious',
            'pulse_quality' => ['Rapid', 'Strong'], 'pulse_rate' => '100', 'parents_notified' => '0',
            'referred_to' => ['EMS/Hospital'], 'temperature' => 'not shown', 'medicine_given' => 'Hidden',
        ])->assertSessionHasNoErrors();

        $record = ClinicRecord::sole();
        $this->assertFalse($record->parents_notified);
        $this->assertNull($record->temperature);
        $this->assertNull($record->medicine_given);

        $this->get(route('nurse.clinic.records.show', $record->id))->assertOk()
            ->assertSee('Rapid, Strong')->assertSee('EMS/Hospital')->assertSee('Description of accident / injury');
        $this->get(route('nurse.consultation', $appointment->id))->assertOk()->assertSee('Fell on the stairs');
        $this->actingAs($this->studentUser)->get(route('student.history'))->assertOk()->assertSee('Fell on the stairs');
    }

    public function test_two_appointments_on_one_day_keep_separate_records(): void
    {
        $this->complete($this->appointment(['status' => 'approved']), 'Migraine');
        $this->complete($this->appointment(['appointment_time' => '15:00', 'status' => 'approved']), 'Sprain');

        $this->assertEqualsCanonicalizing(['Migraine', 'Sprain'], ClinicRecord::pluck('assessment')->all());
    }

    public function test_students_cannot_open_nurse_clinic_records(): void
    {
        $this->complete($this->appointment(['status' => 'approved']));

        $this->actingAs($this->studentUser)->get('/nurse/clinic-records')->assertForbidden();
        $this->get('/nurse/clinic-records/' . ClinicRecord::sole()->id)->assertForbidden();
    }

    public function test_booking_accepts_only_dates_when_a_nurse_is_available(): void
    {
        $second = User::factory()->create(['role' => 'nurse']);

        $this->schedule('2026-03-09', 'in');
        $this->schedule('2026-03-11', 'in');
        $this->schedule('2026-03-12', 'out');
        $this->schedule('2026-03-13', 'out');
        $this->schedule('2026-03-13', 'in', $second);

        // Past, out, and never scheduled.
        foreach (['2026-03-09', '2026-03-12', '2026-03-16'] as $date) {
            $this->book($date, '09:00')->assertSessionHasErrors('appointment_date');
        }
        $this->assertSame(0, Appointment::count());

        // One nurse is enough when another is out.
        foreach (['2026-03-11', '2026-03-13'] as $date) {
            $this->book($date, '09:00')->assertSessionHasNoErrors();
        }

        $this->get(route('student.appointments.create'))->assertOk()->assertViewHas('availability', fn ($days) => $days->toArray() === [
            '2026-03-11' => [$this->nurse->name],
            '2026-03-12' => [],
            '2026-03-13' => [$second->name],
        ]);
    }

    public function test_booking_accepts_only_free_future_times_in_clinic_hours(): void
    {
        $this->schedule('2026-03-10', 'in');
        $this->schedule('2026-03-11', 'in');

        foreach (['08:00', '11:00', '13:00', '16:30'] as $time) {
            $this->book('2026-03-11', $time)->assertSessionHasNoErrors();
        }

        // Outside clinic hours, or not the start of a 30-minute slot.
        foreach (['03:00', '07:30', '08:01', '09:15', '11:30', '12:30', '17:00', 'banana'] as $time) {
            $this->book('2026-03-11', $time)->assertSessionHasErrors('appointment_time');
        }

        // The booking page lists the booked times.
        $this->get(route('student.appointments.create'))->assertOk()->assertViewHas('booked', fn ($days) => $days->toArray() === [
            '2026-03-11' => ['08:00', '11:00', '13:00', '16:30'],
        ]);

        $this->book('2026-03-11', '08:00')->assertSessionHasErrors('appointment_time');
        $this->book('2026-03-10', '09:00')->assertSessionHasErrors('appointment_time');
        $this->assertSame(4, Appointment::count());

        // A cancelled time is free again.
        Appointment::query()->update(['status' => 'cancelled']);
        $this->get(route('student.appointments.create'))->assertViewHas('booked', fn ($days) => $days->isEmpty());
        $this->book('2026-03-11', '08:00')->assertSessionHasNoErrors();
    }

    public function test_a_student_has_one_open_visit_at_a_time(): void
    {
        $this->schedule('2026-03-10', 'in');
        $this->schedule('2026-03-11', 'in');
        $mine = fn () => Appointment::where('student_id', $this->student->id);

        // An old visit that was never closed does not count.
        $this->appointment(['appointment_date' => '2026-03-02', 'status' => 'approved']);

        $this->book('2026-03-10', '13:00', $this->studentUser)->assertSessionHasNoErrors();
        $this->get(route('student.appointments.create'))->assertOk()->assertSee('You already have a visit on Tuesday, March 10');
        foreach (['2026-03-10', '2026-03-11'] as $date) {
            $this->book($date, '14:00', $this->studentUser)->assertSessionHasErrors('appointment_date');
        }
        $this->assertSame(2, $mine()->count());

        foreach (['cancelled', 'completed'] as $i => $status) {
            $mine()->update(['status' => $status]);
            $this->get(route('student.appointments.create'))->assertDontSee('You already have a visit');
            $this->book('2026-03-11', "1{$i}:00", $this->studentUser)->assertSessionHasNoErrors();
        }
    }

    public function test_a_day_marked_out_warns_the_nurse_and_the_booked_student(): void
    {
        $second = User::factory()->create(['role' => 'nurse']);
        $this->schedule('2026-03-11', 'in');
        $this->schedule('2026-03-11', 'in', $second);
        $this->appointment(['appointment_date' => '2026-03-11', 'status' => 'approved']);

        $out = fn (User $nurse, string $date = '2026-03-11') => $this->actingAs($nurse)
            ->post(route('nurse.schedule.save'), ['schedule_date' => $date, 'status' => 'out']);
        $dashboard = fn () => $this->actingAs($this->studentUser)->get(route('user.dashboard'))->assertOk();
        $notice = 'No nurse is available on Wednesday, March 11.';

        // Another nurse is still in, and a day without visits needs no warning.
        $out($this->nurse)->assertRedirect(route('nurse.schedule'))->assertSessionMissing('error');
        $out($this->nurse, '2026-03-12')->assertRedirect(route('nurse.schedule'))->assertSessionMissing('error');
        $dashboard()->assertDontSee($notice);

        $out($second)->assertRedirect(route('nurse.appointments', ['date' => '2026-03-11']))->assertSessionHas('error');
        $this->get(route('nurse.appointments', ['date' => '2026-03-11']))->assertOk()->assertSee('1 visit is still booked')->assertSee('Ana Cruz');
        $dashboard()->assertSee($notice);
    }

    public function test_a_consultation_needs_notes_and_cannot_be_done_before_its_day(): void
    {
        $notes = ['symptoms' => 'Fever', 'treatment' => 'Rest'];
        $today = $this->appointment(['status' => 'approved']);
        $url = route('nurse.consultation.complete', $today->id);

        $this->actingAs($this->nurse)->post($url)->assertSessionHasErrors(['symptoms', 'treatment']);
        $this->post($url, ['symptoms' => '   '] + $notes)->assertSessionHasErrors('symptoms');
        $this->assertSame('approved', $today->fresh()->status);

        $later = $this->appointment(['appointment_date' => '2026-03-20', 'status' => 'approved']);
        $this->get(route('nurse.consultations'))->assertOk()
            ->assertSee('On a later day')
            ->assertSee(route('nurse.consultation', $today->id))
            ->assertDontSee(route('nurse.consultation', $later->id));
        $this->get(route('nurse.consultation', $later->id))->assertSessionHas('error');
        $this->post(route('nurse.consultation.complete', $later->id), $notes)->assertSessionHas('error');
        $this->assertSame('approved', $later->fresh()->status);
        $this->assertSame(0, ClinicRecord::count());

        $this->travelTo('2026-03-20 08:00:00');
        $this->post(route('nurse.consultation.complete', $later->id), $notes)->assertSessionHas('success');
    }

    public function test_a_corrected_record_keeps_the_first_nurse_and_the_old_values(): void
    {
        $appointment = $this->appointment(['status' => 'approved']);
        $this->complete($appointment, 'Migraine');
        $record = ClinicRecord::sole();

        // Saving the same values again is not a change.
        $this->complete($appointment, 'Migraine')->assertSessionHas('success');
        $this->assertSame(0, $record->corrections()->count());

        $first = $this->nurse;
        $this->nurse = User::factory()->create(['role' => 'nurse', 'name' => 'Second Nurse']);
        $this->complete($appointment, 'Tension headache')->assertSessionHas('success');

        $this->assertSame([$first->id, 'Tension headache'], [$record->fresh()->nurse_id, $record->fresh()->assessment]);
        $correction = $record->corrections()->sole();
        $this->assertSame($this->nurse->id, $correction->user_id);
        $this->assertEquals([['label' => 'Diagnosis', 'from' => 'Migraine', 'to' => 'Tension headache']], $correction->details);

        $this->get(route('nurse.clinic.records.show', $record->id))->assertOk()
            ->assertSee($first->name)->assertSee('Changes to this record')->assertSee('Second Nurse')->assertSee('From “Migraine” to “Tension headache”');
    }

    public function test_finished_appointments_cannot_be_cancelled_or_reopened(): void
    {
        $done = $this->appointment(['status' => 'completed']);

        $this->actingAs($this->nurse)->post(route('nurse.appointment.cancel', $done->id))->assertSessionHas('error');
        $this->actingAs($this->studentUser)->patch(route('student.appointments.cancel', $done->id))
            ->assertSessionHas('error')->assertSessionMissing('success');
        $this->assertSame('completed', $done->fresh()->status);

        $cancelled = $this->appointment(['status' => 'cancelled']);
        $this->complete($cancelled)->assertSessionHas('error');
        $this->assertSame('cancelled', $cancelled->fresh()->status);
        $this->assertSame(0, ClinicRecord::count());

        $pending = $this->appointment();
        $this->actingAs($this->studentUser)->patch(route('student.appointments.cancel', $pending->id))->assertSessionHas('success');
        $this->assertSame('cancelled', $pending->fresh()->status);
    }

    public function test_student_pages_handle_approved_and_past_appointments(): void
    {
        $this->appointment(['appointment_date' => '2026-01-05', 'reason' => 'Old visit']);
        $this->appointment(['appointment_date' => '2026-03-12', 'reason' => 'Next visit', 'status' => 'approved']);

        $this->actingAs($this->studentUser)->get(route('student.appointments'))->assertOk();
        $this->get(route('user.dashboard'))->assertSee('Next visit')->assertDontSee('Old visit');
    }

    public function test_login_is_limited_after_five_wrong_passwords(): void
    {
        $login = fn (string $password) => $this->post('/login', [
            'email' => $this->nurse->email,
            'password' => $password,
        ]);

        for ($i = 0; $i < 5; $i++) {
            $login('wrong');
        }

        $login('password')->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->travel(61)->seconds();
        $login('password')->assertRedirect(route('nurse.dashboard'));
    }

    public function test_google_login_only_accepts_existing_verified_accounts(): void
    {
        config(['services.google.client_id' => null]);
        $this->get(route('google.redirect'))->assertRedirect(route('login'))->assertSessionHasErrors('email');

        $google = fn (string $email, bool $verified) => Socialite::shouldReceive('driver->user')->once()->andReturn(
            (new GoogleUser)->setRaw(['email_verified' => $verified])->map(['email' => $email])
        );

        $google('stranger@example.com', true);
        $this->get(route('google.callback'))->assertSessionHasErrors('email');
        $this->assertGuest();

        $google($this->nurse->email, false);
        $this->get(route('google.callback'))->assertSessionHasErrors('email');
        $this->assertGuest();

        $google($this->nurse->email, true);
        $this->get(route('google.callback'))->assertRedirect(route('nurse.dashboard'));
        $this->assertAuthenticatedAs($this->nurse);
    }

    public function test_database_seeder_can_run_twice(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class);

        $this->assertDatabaseHas('users', ['email' => 'test@example.com']);
    }
}
