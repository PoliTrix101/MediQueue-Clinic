<?php

namespace Tests\Feature;

use App\Models\LibraryMedicine;
use App\Models\LibraryMiss;
use App\Models\LibraryScore;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Educational Horror Mode. Its rules (questions, timer, winning) are tested in tests/js/quiz.test.mjs. */
class LibraryTest extends TestCase
{
    use RefreshDatabase;

    private const NEW = ['name' => 'Loratadine', 'drug_class' => 'Antihistamine', 'definition' => 'Relieves hay fever without making you sleepy', 'common_use' => 'Taken once a day for allergies.'];

    private function user(string $role = 'user'): User
    {
        return User::factory()->create(['role' => $role]);
    }

    private function finished(array $changes = []): array
    {
        return $changes + ['won' => false, 'books' => 5, 'correct' => 3, 'score' => 380, 'missed' => [LibraryMedicine::firstWhere('name', 'Losartan')->id]];
    }

    public function test_a_guest_gets_nothing_of_the_game(): void
    {
        $this->get('/maze/library')->assertRedirect(route('maze')); // that page has the login
        $this->getJson('/maze/library/play')->assertUnauthorized();
        $this->getJson('/maze/library/medicines')->assertUnauthorized();
        $this->postJson('/maze/library/runs', [])->assertUnauthorized();
        $this->assertDirectoryDoesNotExist(public_path('js/library'));
    }

    public function test_everybody_with_an_account_can_play(): void
    {
        foreach (['user', 'nurse', 'staff', 'admin'] as $role) {
            $user = $this->user($role);
            $this->actingAs($user)->get('/maze')->assertSee(route('library'), false);
            $this->actingAs($user)->get('/maze/library')->assertOk()
                ->assertSee(['Jumpscares.', 'Loud sounds.', 'Flashing lights.', 'Blood.', 'Reduced flashing', 'Low-scare mode', 'Volume'])
                ->assertSeeInOrder(['GAME OVER', 'The right answer', 'Retry', 'Exit']);
        }
    }

    public function test_the_game_has_its_own_scripts_and_those_of_the_house(): void
    {
        $answer = $this->actingAs($this->user())->getJson('/maze/library/play')->assertOk();
        $files = $answer->json();

        foreach (['library', 'quiz', 'haunt', 'noise', 'panel', 'engine', 'maze', 'house', 'nurse', 'audio'] as $name) {
            $this->assertArrayHasKey($name, $files);
        }
        // Every script that another one asks for is there, or the page could not start
        foreach ($files as $name => $text) {
            preg_match_all("#from '[./]+(?:maze/)?(\w+)\.js'#", $text, $asked);
            preg_match_all('#^(?:import|export)\b[^;\n]* from \'#m', $text, $all);
            $this->assertCount(count($all[0]), $asked[1], $name);
            $this->assertSame([], array_values(array_diff($asked[1], array_keys($files))), $name);
        }
        $this->assertArrayNotHasKey('library', $this->actingAs($this->user())->getJson('/maze/play')->json()); // the maze does not carry it
    }

    public function test_the_ten_starter_medicines_are_there(): void
    {
        $list = $this->actingAs($this->user())->getJson('/maze/library/medicines')->assertOk()->json('medicines');

        $this->assertSame(['Paracetamol', 'Ibuprofen', 'Amoxicillin', 'Cetirizine', 'Salbutamol', 'Omeprazole', 'Metformin', 'Losartan', 'Furosemide', 'Warfarin'], array_column($list, 'name'));
        $this->assertSame('Penicillin antibiotic', $list[2]['drug_class']);
        $this->assertSame('Treats certain bacterial infections', $list[2]['definition']);
        foreach ($list as $medicine) {
            $this->assertNotSame('', $medicine['common_use']);
        }
    }

    public function test_only_the_best_score_is_kept(): void
    {
        $user = $this->user();
        $send = fn (array $changes) => $this->actingAs($user)->postJson('/maze/library/runs', $this->finished($changes))->assertOk();

        $send([])->assertJson(['best' => 380, 'new_best' => true]);
        $send(['correct' => 1, 'score' => 110, 'books' => 7])->assertJson(['best' => 380, 'new_best' => false]);
        $send(['won' => true, 'correct' => 9, 'score' => 1200, 'books' => 10, 'missed' => []])->assertJson(['best' => 1200, 'new_best' => true]);

        $score = LibraryScore::sole();
        $this->assertSame([1200, 10, 3, 1], [$score->best_score, $score->best_books, $score->runs, $score->wins]);
        $this->actingAs($this->user())->getJson('/maze/library/medicines')->assertJsonPath('record.best', 0); // everybody has their own
    }

    public function test_a_score_that_cannot_be_is_refused(): void
    {
        $user = $this->user();
        foreach ([['score' => 999999], ['score' => 299], ['score' => 451], ['books' => 11], ['books' => -1], ['correct' => -1], ['score' => 'a lot'], ['won' => 'perhaps'], ['missed' => [1, 2, 3, 4]], ['missed' => ['x']], ['missed' => null]] as $wrong) {
            $this->actingAs($user)->postJson('/maze/library/runs', $this->finished($wrong))->assertUnprocessable();
        }
        $this->assertSame(0, LibraryScore::count());
    }

    public function test_the_medicines_that_a_player_misses_most_come_first(): void
    {
        $user = $this->user();
        $ids = LibraryMedicine::pluck('id', 'name');
        // Three lives, so up to three in one run, and the same one can be in it twice. Also when the player won in the end.
        $this->actingAs($user)->postJson('/maze/library/runs', $this->finished(['missed' => [$ids['Warfarin'], $ids['Losartan'], $ids['Warfarin']]]))->assertOk();
        $this->actingAs($user)->postJson('/maze/library/runs', $this->finished(['won' => true, 'missed' => [$ids['Warfarin']]]))->assertOk();
        $this->actingAs($user)->postJson('/maze/library/runs', $this->finished(['missed' => [99999]]))->assertOk(); // the admin deleted it in the meantime

        $this->actingAs($user)->getJson('/maze/library/medicines')
            ->assertJsonPath('record.missed', [['name' => 'Warfarin', 'times' => 3], ['name' => 'Losartan', 'times' => 1]]);
        $this->actingAs($this->user('admin'))->get('/admin/game-medicines')->assertOk()->assertSee($user->name)->assertSee('Warfarin');
    }

    public function test_only_an_admin_manages_the_medicines(): void
    {
        $medicine = LibraryMedicine::first();
        foreach (['user', 'nurse', 'staff'] as $role) {
            $user = $this->user($role);
            foreach ([['get', '/admin/game-medicines'], ['get', '/admin/game-medicines/create'], ['post', '/admin/game-medicines'], ['get', "/admin/game-medicines/{$medicine->id}/edit"], ['put', "/admin/game-medicines/{$medicine->id}"], ['delete', "/admin/game-medicines/{$medicine->id}"]] as [$way, $address]) {
                $this->assertFalse($this->actingAs($user)->{$way}($address, $way === 'get' ? [] : self::NEW)->isOk(), "{$role}: {$way} {$address}");
            }
        }
        $this->assertSame(10, LibraryMedicine::count());
        $this->assertSame('Paracetamol', $medicine->fresh()->name);
    }

    public function test_an_admin_adds_changes_and_deletes_a_medicine(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin)->get('/admin/users')->assertSee(route('admin.library.index'), false); // the link in the sidebar
        $this->actingAs($admin)->get('/admin/game-medicines/create')->assertOk();

        $this->actingAs($admin)->post('/admin/game-medicines', self::NEW)->assertRedirect(route('admin.library.index'));
        $medicine = LibraryMedicine::firstWhere('name', 'Loratadine');
        $this->actingAs($admin)->get('/admin/game-medicines')->assertSee('Loratadine');
        $this->actingAs($admin)->get("/admin/game-medicines/{$medicine->id}/edit")->assertOk()->assertSee('Relieves hay fever without making you sleepy');

        $this->actingAs($admin)->put("/admin/game-medicines/{$medicine->id}", ['name' => 'Claritin'] + self::NEW)->assertSessionHasNoErrors();
        $names = $this->actingAs($this->user())->getJson('/maze/library/medicines')->json('medicines.*.name');
        $this->assertContains('Claritin', $names); // the next run already has it
        $this->assertNotContains('Loratadine', $names);

        LibraryMiss::create(['user_id' => $admin->id, 'library_medicine_id' => $medicine->id, 'times' => 1]);
        $this->actingAs($admin)->delete("/admin/game-medicines/{$medicine->id}")->assertRedirect(route('admin.library.index'));
        $this->assertModelMissing($medicine);
        $this->assertSame(0, LibraryMiss::count());
    }

    public function test_two_medicines_cannot_be_the_same_answer(): void
    {
        $admin = $this->user('admin');
        $old = LibraryMedicine::first();

        $this->actingAs($admin)->post('/admin/game-medicines', ['name' => $old->name] + self::NEW)->assertSessionHasErrors('name');
        $this->actingAs($admin)->post('/admin/game-medicines', ['definition' => $old->definition] + self::NEW)->assertSessionHasErrors('definition');
        $this->actingAs($admin)->post('/admin/game-medicines', [])->assertSessionHasErrors(['name', 'drug_class', 'definition', 'common_use']);
        $this->actingAs($admin)->put("/admin/game-medicines/{$old->id}", $old->only(['name', 'drug_class', 'definition']) + ['common_use' => 'Something new.'])->assertSessionHasNoErrors();
        $this->assertSame(10, LibraryMedicine::count());
    }

    public function test_four_medicines_always_stay(): void
    {
        $admin = $this->user('admin');
        foreach (LibraryMedicine::pluck('id') as $id) {
            $this->actingAs($admin)->delete("/admin/game-medicines/{$id}");
        }
        $this->assertSame(4, LibraryMedicine::count());
    }
}
