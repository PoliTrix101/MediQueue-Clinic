<?php

namespace Tests\Feature;

use App\Models\AccountArchive;
use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Tests\TestCase;

/** The admin archives the accounts of people who left. Nothing is deleted, and it can be undone. */
class ArchiveTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $nurse;

    private Student $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-12-30 10:00:00');
        $this->admin = User::factory()->create(['role' => 'admin', 'name' => 'Greta Lim']);
        $this->nurse = $this->nurse('Nina Santos', 'nina@example.com');
        $this->ana = $this->person('Ana');
        $this->actingAs($this->admin);
    }

    private function nurse(string $name, string $email): User
    {
        $nurse = User::factory()->create(['role' => 'nurse', 'name' => $name, 'email' => $email, 'password' => Hash::make('nurse-password')]);
        $nurse->forceFill(['nurse_position' => 'Head Nurse', 'nurse_status' => 'in'])->save();

        return $nurse;
    }

    private function person(string $name, ?string $position = null): Student
    {
        $user = User::factory()->create(['role' => $position ? 'staff' : 'user', 'name' => "{$name} Cruz", 'email' => strtolower($name) . '@llcc.edu.ph', 'password' => Hash::make('own-password')]);

        return $user->student()->create(['student_id' => "ID-{$name}", 'first_name' => $name, 'last_name' => 'Cruz', 'position' => $position, 'course' => $position ? null : 'BSIT', 'year_level' => $position ? null : '4th Year'] + self::CONTACTS);
    }

    private function visit(string $date, string $status, array $more = []): Appointment
    {
        $visit = (new Appointment)->forceFill($more + ['student_id' => $this->ana->id, 'appointment_date' => $date, 'appointment_time' => '14:00', 'reason' => 'Fever', 'status' => $status]);
        $visit->save();

        return $visit;
    }

    private function archive(User $user, array $values = ['reason' => 'Duplicate account'])
    {
        return $this->actingAs($this->admin->fresh())->post(route('admin.archive.store', $user), $values);
    }

    // The message after a click has the name in it, and is shown once.
    private function readMessage(): void
    {
        $this->get(route('admin.library.index'))->assertOk();
    }

    private function login(string $email, string $password)
    {
        $this->post(route('logout'));
        $this->app['auth']->forgetGuards();

        return $this->post(route('login'), ['email' => $email, 'password' => $password]);
    }

    public function test_an_archived_account_leaves_the_lists_and_is_in_the_archive_with_the_reason(): void
    {
        $this->get(route('admin.students.show', $this->ana))->assertOk()->assertSee('Archive account')->assertSee('Graduated')->assertDontSee('Retired');
        $this->archive($this->ana->user, ['reason' => 'Graduated', 'note' => 'Batch 2026'])->assertSessionHas('success');
        $this->readMessage();

        foreach (['admin.students.index', 'admin.users.index'] as $list) {
            $this->get(route($list))->assertOk()->assertDontSee('Ana Cruz');
            // A search says where to look, so the admin does not make a second account.
            $this->get(route($list, ['search' => 'ana']))->assertSee('1 account in the archive fits')->assertSee(route('admin.archive.index', ['search' => 'ana']));
        }
        $dashboard = $this->get(route('admin.dashboard'))->assertOk();
        $this->assertSame([2, 0], [$dashboard->viewData('totalUsers'), $dashboard->viewData('totalStudents')]);

        $this->get(route('admin.archive.index'))->assertOk()
            ->assertSeeInOrder(['Ana Cruz', 'ana@llcc.edu.ph', 'Graduated', 'Batch 2026', 'Dec 30, 2026', 'by Greta Lim', 'Restore']);
        $this->get(route('admin.archive.index', ['search' => 'ID-Ana']))->assertSee('Ana Cruz');
        $this->get(route('admin.archive.index', ['search' => 'Ben']))->assertDontSee('Ana Cruz')->assertSee('Nobody found');

        foreach ([route('admin.students.show', $this->ana), route('admin.users.show', $this->ana->user)] as $page) {
            $this->get($page)->assertOk()->assertSee('In the archive since December 30, 2026')->assertDontSee('id="archiveDialog"', false);
        }
    }

    public function test_the_reason_is_needed_and_admins_cannot_be_archived(): void
    {
        $user = $this->ana->user;

        $this->archive($user, [])->assertSessionHasErrors('reason');
        $this->archive($user, ['reason' => 'Retired'])->assertSessionHasErrors('reason'); // for staff and nurses
        $this->archive($user, ['reason' => AccountArchive::OTHER])->assertSessionHasErrors('note');
        $this->archive($this->admin, ['reason' => 'Retired'])->assertNotFound();
        $this->get(route('admin.users.show', $this->admin))->assertOk()->assertDontSee('id="archiveDialog"', false);
        $this->assertSame(0, AccountArchive::count() + User::archived()->count());

        // A second click changes nothing.
        $this->archive($user)->assertSessionHas('success');
        $this->archive($user)->assertSessionHas('error');
        $this->assertSame(1, AccountArchive::count());
    }

    public function test_only_the_admin_opens_the_archive(): void
    {
        foreach ([$this->nurse, $this->ana->user] as $user) {
            $this->actingAs($user)->get(route('admin.archive.index'))->assertForbidden();
            $this->post(route('admin.archive.store', $this->nurse), ['reason' => 'Resigned'])->assertForbidden();
            $this->delete(route('admin.archive.destroy', $this->nurse))->assertForbidden();
        }
        $this->assertSame(0, User::archived()->count());
    }

    public function test_an_archived_account_cannot_log_in_until_it_is_restored(): void
    {
        $this->archive($this->nurse, ['reason' => 'Resigned']);

        // Only the right password says that the account is in the archive.
        $this->login('nina@example.com', 'wrong')->assertSessionHasErrors(['email' => 'The email or MediQueue password is incorrect.']);
        $this->login('nina@example.com', 'nurse-password')->assertSessionHasErrors(['email' => User::ARCHIVED_MESSAGE]);
        $this->assertGuest();

        $this->actingAs($this->admin)->post(route('admin.users.temporary-password', $this->nurse))->assertNotFound();
        $this->delete(route('admin.archive.destroy', $this->nurse))->assertSessionHas('success');
        $this->login('nina@example.com', 'nurse-password')->assertSessionHasNoErrors()->assertRedirect(route('nurse.dashboard'));

        // The history keeps both days.
        $this->actingAs($this->admin)->readMessage();
        $this->get(route('admin.archive.index'))->assertDontSee('Nina Santos');
        $this->get(route('admin.archive.index', ['show' => 'restored']))->assertSeeInOrder(['Nina Santos', 'Resigned', 'by Greta Lim', 'by Greta Lim']);
        $this->delete(route('admin.archive.destroy', $this->nurse))->assertSessionHas('error');
    }

    public function test_google_login_is_refused_too(): void
    {
        $this->archive($this->ana->user);
        $this->post(route('logout'));

        $raw = ['email' => 'ana@llcc.edu.ph', 'email_verified' => true, 'hd' => 'llcc.edu.ph', 'name' => 'Ana Cruz'];
        Socialite::shouldReceive('driver->user')->once()->andReturn((new GoogleUser)->setRaw($raw)->map(['email' => $raw['email'], 'name' => $raw['name']]));

        $this->get(route('google.callback'))->assertRedirect(route('login'))->assertSessionHasErrors(['email' => User::ARCHIVED_MESSAGE]);
        $this->assertGuest();
        $this->assertSame(1, User::where('email', 'ana@llcc.edu.ph')->count());
    }

    public function test_somebody_who_is_logged_in_is_out_at_the_next_click(): void
    {
        $this->archive($this->ana->user);

        $this->actingAs($this->ana->user->fresh())->get(route('user.dashboard'))->assertRedirect(route('login'))->assertSessionHasErrors(['email' => User::ARCHIVED_MESSAGE]);
        $this->assertGuest();
        $this->actingAs($this->ana->user->fresh())->getJson(route('clinic.turn'))->assertUnauthorized();
        $this->assertGuest();
    }

    public function test_booked_visits_are_cancelled_but_started_visits_and_records_stay(): void
    {
        $booked = $this->visit('2026-12-31', 'approved');
        DB::table('queue_tickets')->insert(['appointment_id' => $booked->id, 'queue_number' => 1, 'status' => 'waiting']);
        $asked = $this->visit('2027-01-04', 'pending');
        $inside = $this->visit('2026-12-30', 'in_consultation');
        $finished = $this->visit('2026-12-01', 'completed');
        ClinicRecord::forceCreate(['student_id' => $this->ana->id, 'appointment_id' => $finished->id, 'nurse_id' => $this->nurse->id, 'visit_date' => '2026-12-01', 'chief_complaint' => 'Fever']);

        $this->archive($this->ana->user)->assertSessionHas('success');

        $this->assertSame(['cancelled', 'cancelled', 'in_consultation', 'completed'], array_map(fn ($visit) => $visit->fresh()->status, [$booked, $asked, $inside, $finished]));
        $this->assertSame('cancelled', DB::table('queue_tickets')->value('status'));

        // The nurse still finds the records, and the person for a walk-in, but not in the list.
        $this->actingAs($this->nurse);
        $this->get(route('nurse.clinic.records'))->assertOk()->assertSee('Ana Cruz');
        $this->get(route('nurse.students'))->assertOk()->assertDontSee('Ana Cruz');
        $this->get(route('nurse.students.show', $this->ana))->assertOk()->assertSee('The admin archived this account on December 30, 2026');
        $this->get(route('nurse.walk-in.create', ['search' => 'Ana']))->assertOk()->assertSee('Account in the archive');
        $this->get(route('nurse.consultation', $inside))->assertOk();

        // Restoring does not bring the bookings back.
        $this->actingAs($this->admin)->delete(route('admin.archive.destroy', $this->ana->user));
        $this->assertSame('cancelled', $booked->fresh()->status);
        $this->actingAs($this->ana->user->fresh())->get(route('user.dashboard'))->assertOk()->assertDontSee('The nurse cancelled your visit');
        $this->get(route('student.appointments'))->assertOk()->assertSee('Your account was archived, so this visit was cancelled.');
    }

    public function test_an_archived_nurse_is_not_in_the_clinic_any_more(): void
    {
        $ben = $this->nurse('Ben Reyes', 'ben@example.com');
        foreach ([[$this->nurse, '2026-12-31'], [$ben, '2027-01-04']] as [$nurse, $day]) {
            DB::table('nurse_schedules')->insert(['nurse_id' => $nurse->id, 'schedule_date' => $day, 'status' => 'in']);
        }
        $book = fn (string $day) => $this->actingAs($this->ana->user)->post(route('student.appointments.store'), ['appointment_date' => $day, 'appointment_time' => '09:00', 'reason' => 'Fever']);

        $this->archive($this->nurse, ['reason' => 'Resigned']);
        $this->assertSame('out', $this->nurse->fresh()->nurse_status);
        $this->readMessage();
        $this->get(route('admin.nurses.index'))->assertSee('Ben Reyes')->assertDontSee('Nina Santos');
        $this->get(route('admin.nurses.show', $this->nurse))->assertOk()->assertSee('In the archive since')->assertDontSee('New temporary password');

        $this->actingAs($this->ana->user);
        foreach (['user.dashboard', 'student.nurse.schedule'] as $page) {
            $this->get(route($page))->assertOk()->assertSee('Ben Reyes')->assertDontSee('Nina Santos');
        }
        $book('2026-12-31')->assertSessionHasErrors('appointment_date');
        $book('2027-01-04')->assertSessionHasNoErrors();
    }

    public function test_a_new_account_with_an_archived_email_points_to_the_archive(): void
    {
        $this->archive($this->nurse, ['reason' => 'Resigned']);

        $values = ['first_name' => 'Nina', 'last_name' => 'Santos', 'nurse_position' => 'Head Nurse', 'position' => 'Janitor', 'student_id' => 'S-1', 'email' => 'nina@example.com', 'id_checked' => 1];
        foreach (['admin.nurses.store', 'admin.registration.store'] as $route) {
            $this->post(route($route), $values)->assertSessionHasErrors(['email' => 'This email belongs to an account in the archive. Restore that account instead.']);
        }
    }
}
