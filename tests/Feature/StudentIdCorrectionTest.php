<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Somebody typed the ID of a classmate. The admin corrects it, and the classmate can sign up. */
class StudentIdCorrectionTest extends TestCase
{
    use RefreshDatabase;

    private const NAME = ['first_name' => 'Ana', 'last_name' => 'Cruz'];

    private Student $ana;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->ana = User::factory()->create(['role' => 'user', 'name' => 'Ana Cruz'])->student()->create(['student_id' => '2026-002'] + self::NAME + self::CONTACTS);
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    // Load the user again, as each real request does.
    private function visitAs(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($user->fresh());
    }

    private function correct(array $values)
    {
        return $this->visitAs($this->admin)->put(route('admin.students.name', $this->ana), $values + self::NAME);
    }

    public function test_the_owner_of_the_id_can_sign_up_after_the_admin_corrected_it(): void
    {
        $ben = User::factory()->create(['role' => 'user', 'name' => 'Ben Reyes']);
        $signUp = fn () => $this->visitAs($ben)->post(route('student.details.store'), ['student_id' => '2026-002', 'first_name' => 'Ben', 'last_name' => 'Reyes'] + self::CONTACTS);
        $signUp()->assertSessionHasErrors('student_id');

        // The admin finds who has the ID, and corrects it.
        $this->visitAs($this->admin)->get(route('admin.students.index', ['search' => '2026-002']))->assertOk()->assertSee(route('admin.students.show', $this->ana));
        $this->get(route('admin.students.show', $this->ana))->assertOk()->assertSee('value="2026-002"', false);
        $this->correct(['student_id' => ' 2026-001 '])->assertRedirect(route('admin.students.show', $this->ana))->assertSessionHas('success');
        $this->assertSame(['2026-001', 'Ana Cruz'], [$this->ana->fresh()->student_id, $this->ana->fresh()->name]);

        $signUp()->assertSessionHasNoErrors();
        $this->assertSame('2026-002', $ben->fresh()->student->student_id);
    }

    public function test_an_id_cannot_be_empty_or_belong_to_somebody_else(): void
    {
        // A nurse made this profile. The admin does not see whose it is.
        Student::create(['student_id' => '2026-009', 'first_name' => 'Secret', 'last_name' => 'Visitor']);

        foreach (['', str_repeat('1', 51), '2026-009'] as $id) {
            $this->correct(['student_id' => $id])->assertSessionHasErrors('student_id');
        }
        $this->assertStringNotContainsString('Secret', session('errors')->first('student_id'));
        $this->assertSame('2026-002', $this->ana->fresh()->student_id);

        // Correcting only the name keeps the ID.
        $this->correct(['student_id' => '2026-002', 'first_name' => 'Anna'])->assertSessionHasNoErrors();
        $this->assertSame(['2026-002', 'Anna Cruz'], [$this->ana->fresh()->student_id, $this->ana->fresh()->name]);
    }

    public function test_only_the_admin_can_do_it(): void
    {
        $this->visitAs($this->ana->user)->put(route('student.profile.update'), ['student_id' => 'X'] + self::CONTACTS)->assertSessionHasNoErrors();
        $this->get(route('student.profile'))->assertOk()->assertSee('Ask the admin if your ID is wrong.');
        foreach ([$this->ana->user, User::factory()->create(['role' => 'nurse'])] as $user) {
            $this->visitAs($user)->put(route('admin.students.name', $this->ana), ['student_id' => 'X'] + self::NAME)->assertForbidden();
        }
        $this->assertSame('2026-002', $this->ana->fresh()->student_id);
    }

    public function test_the_search_looks_at_every_page_and_only_at_students_with_an_account(): void
    {
        foreach (range(1, 16) as $i) {
            User::factory()->create(['role' => 'user'])->student()->create(['student_id' => "X-$i", 'first_name' => "Other$i", 'last_name' => 'Person', 'course' => 'BSIT'] + self::CONTACTS);
        }
        Student::create(['student_id' => '2026-0020', 'first_name' => 'Secret', 'last_name' => 'Visitor']);
        $list = fn (array $query) => $this->visitAs($this->admin)->get(route('admin.students.index', $query))->assertOk();

        $list([])->assertSee('Next', false);
        $list(['search' => 'Cruz, Ana'])->assertSee('Ana Cruz')->assertDontSee('Other1');
        $list(['search' => '2026-002'])->assertSee('Ana Cruz')->assertDontSee('Secret');
        $list(['search' => 'Ana', 'course' => 'BSIT'])->assertDontSee('Ana Cruz')->assertSee('No students found');
        $list(['search' => 'Person'])->assertSee('16 students for')->assertSee('search=Person', false);
    }
}
