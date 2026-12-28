<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Tests\TestCase;

/** The horror game behind the front door of the school on the login page. */
class MazeTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_guest_only_gets_the_login(): void
    {
        $this->get('/maze')->assertOk()
            ->assertSee('Who goes in?')
            ->assertSee(route('google.redirect', ['to' => 'maze']), false)
            ->assertDontSee('data-mode=', false)
            ->assertDontSee(route('maze.game'), false);
    }

    public function test_a_guest_cannot_get_the_game_or_be_verified(): void
    {
        $this->get('/maze/play')->assertRedirect(route('login'));
        $this->getJson('/maze/play')->assertUnauthorized();
        $this->getJson('/maze/verify')->assertUnauthorized();
        $this->getJson('/maze/house')->assertUnauthorized();
        $this->assertDirectoryDoesNotExist(public_path('js/maze')); // or anybody could take the scripts from there
    }

    public function test_the_pop_up_shows_the_account_of_the_user(): void
    {
        $user = User::factory()->create(['name' => 'Ana Cruz', 'role' => 'nurse']);

        $this->actingAs($user)->getJson('/maze/verify')->assertOk()->assertExactJson([
            'verified' => true, 'id' => $user->id, 'name' => 'Ana Cruz', 'email' => $user->email, 'role' => 'Nurse',
        ]);
    }

    public function test_a_user_gets_the_game_with_every_difficulty_and_the_last_words(): void
    {
        $page = $this->actingAs(User::factory()->create())->get('/maze')->assertOk()->assertDontSee('Who goes in?');

        foreach (['none', 'easy', 'medium', 'hard', 'extreme', 'nightmare'] as $mode) {
            $page->assertSee("data-mode=\"{$mode}\"", false);
        }
        $page->assertSeeInOrder(['THANKS FOR PLAYING', 'PLEASE SEND FEEDBACK TO OUR CLINIC', 'TY <3']);
    }

    /** An empty line above <?php is sent in front of every answer. Pages do not mind, but the browser cannot read the pack any more. */
    public function test_nothing_is_sent_in_front_of_the_pack(): void
    {
        foreach (['routes/web.php', 'routes/console.php', 'bootstrap/app.php', 'app/Http/Controllers/MazeController.php'] as $file) {
            $this->assertStringStartsWith('<?php', file_get_contents(base_path($file)), $file);
        }
    }

    public function test_the_pictures_of_the_house_come_only_once(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->get('/maze')->assertSee(route('maze.pack'), false);

        $answer = $this->actingAs($user)->get('/maze/house')->assertOk()->assertHeader('Content-Type', 'application/octet-stream');
        $this->assertStringContainsString('private', $answer->headers->get('Cache-Control'));

        // The pack starts with a list of everything that is in it
        $pack = file_get_contents(resource_path('maze/house.pack'));
        $list = json_decode(substr($pack, 4, unpack('V', $pack)[1]), true);
        $this->assertArrayHasKey('nurse', $list['files']);
        $this->assertArrayHasKey('kids', $list['files']);
        $this->assertArrayHasKey('hold', $list['models']); // your hand with the gun
        $this->assertArrayHasKey('bed', $list['models']);

        $this->actingAs($user)->get('/maze/house', ['If-None-Match' => $answer->headers->get('ETag')])->assertStatus(304);
    }

    public function test_the_game_comes_in_one_answer_and_only_once(): void
    {
        $answer = $this->actingAs(User::factory()->create())->get('/maze/play')->assertOk()
            ->assertJsonStructure(['main', 'maze', 'doors', 'models', 'engine', 'real', 'house', 'flesh', 'child', 'nurse', 'ghost', 'scare', 'kids', 'visit', 'voice', 'gun', 'hands', 'sanity', 'player', 'audio', 'ui']);

        // The numbers of books that the menu promises are the numbers in the game
        foreach (['none' => 0, 'easy' => 7, 'medium' => 8, 'hard' => 9, 'extreme' => 10, 'nightmare' => 15] as $mode => $books) {
            $this->assertMatchesRegularExpression("/{$mode}: \\{[^}]*books: {$books},/", $answer->json('ghost'));
        }
        $this->get('/maze/play', ['If-None-Match' => $answer->headers->get('ETag')])->assertStatus(304);
    }

    public function test_google_brings_you_back_to_the_maze_only_when_you_came_from_there(): void
    {
        config(['services.google.client_id' => 'x', 'services.google.client_secret' => 'x']);
        $user = User::factory()->create(['email' => 'ana@llcc.edu.ph', 'role' => 'nurse']);
        $raw = ['email' => $user->email, 'email_verified' => true, 'hd' => 'llcc.edu.ph', 'name' => $user->name];
        Socialite::shouldReceive('driver->user')->andReturn((new GoogleUser)->setRaw($raw)->map(['email' => $raw['email'], 'name' => $raw['name']]));
        Socialite::shouldReceive('driver->with->redirect')->andReturn(redirect('https://accounts.google.com'));

        $this->get('/auth/google?to=maze')->assertRedirect();
        $this->get('/auth/google/callback')->assertRedirect(route('maze'));
        $this->post('/logout');
        $this->get('/auth/google')->assertRedirect();
        $this->get('/auth/google/callback')->assertRedirect(route('nurse.dashboard'));
    }

    public function test_the_school_on_the_login_page_leads_to_the_maze(): void
    {
        $this->get('/login')->assertOk()
            ->assertSee('data-maze="'.route('maze').'"', false)
            ->assertSee('data-way="school"', false);
    }
}
