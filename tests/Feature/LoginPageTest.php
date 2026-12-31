<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class LoginPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_comes_first_and_a_lost_password_has_a_way_out(): void
    {
        $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['Continue with Google', 'or use a MediQueue password', 'name="password"', 'data-open="passwordHelp"', 'id="passwordHelp"'], false)
            ->assertDontSee('role="alert"', false)
            ->assertDontSee('autofocus');
    }

    public function test_the_page_shows_the_logo_and_the_tab_icon(): void
    {
        $this->get(route('login'))->assertOk()
            ->assertSee('images/logo.svg', false)
            ->assertSee('favicon.svg', false);
    }

    public function test_the_sky_around_the_clinic_follows_the_time(): void
    {
        $skies = [
            '04:59' => 'night', '05:00' => 'dusk', '06:59' => 'dusk', '07:00' => 'day',
            '16:29' => 'day', '16:30' => 'dusk', '18:29' => 'dusk', '18:30' => 'night',
        ];

        foreach ($skies as $time => $sky) {
            $this->travelTo(today()->setTimeFromTimeString($time));
            $this->get(route('login'))->assertOk()->assertSee('data-sky="' . $sky . '"', false);
        }
    }

    public function test_every_sky_has_all_the_pictures_of_the_clinic(): void
    {
        $skies = ['12:00' => 'day', '17:30' => 'dusk', '21:00' => 'night'];

        foreach ($skies as $time => $sky) {
            $this->travelTo(today()->setTimeFromTimeString($time));
            preg_match_all('~images/clinic/([\w-]+)\.webp~', $this->get(route('login'))->getContent(), $pictures);

            // login.js shows another sky by changing these names, so each picture must exist for all of them.
            $this->assertContains("clinic-{$sky}", $pictures[1]);
            foreach (array_unique($pictures[1]) as $picture) {
                $this->assertStringContainsString("-{$sky}", $picture);
                $this->assertFileExists(public_path("images/clinic/{$picture}.webp"));
            }
        }
    }

    public function test_the_nurse_opens_the_view_inside_the_clinic(): void
    {
        // Her button stays hidden until login.js knows that the browser can draw the inside.
        $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['class="enter" aria-haspopup="dialog" hidden', 'Look inside', 'id="inside"', 'Back to log in'], false)
            // Nothing of it loads before somebody presses her, so logging in stays fast.
            ->assertDontSee('<script src="' . asset('js/pov.js'), false)
            ->assertDontSee('<script src="' . asset('js/walk.js'), false)
            ->assertDontSee('<script src="' . asset('js/store.js'), false)
            ->assertDontSee('<script src="' . asset('js/sound.js'), false)
            ->assertDontSee('clinic/pov-', false);
    }

    public function test_the_monitor_inside_the_clinic_leads_to_the_login_form(): void
    {
        // pov.js shows .auth on the monitor, puts the button on it, and then moves to this heading in the form.
        $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['class="auth"', 'class="auth-form login"', '<h1 tabindex="-1">Log in</h1>', 'id="inside"', 'class="pov-monitor"', 'Log in</span>', 'class="pov-says"'], false);
    }

    public function test_the_clinic_has_sounds_that_you_can_turn_off_and_a_storage_room(): void
    {
        $page = $this->get(route('login'))->assertOk()
            ->assertSee('data-medicines="' . route('clinic.medicines') . '"', false)
            ->assertSeeInOrder(['class="pov-quality"', 'class="pov-sound" aria-label="Sound"', 'data-way="store"', 'Open the storage room', 'data-way="out"', 'class="pov-card"', 'aria-label="Put it back"', 'Only the nurse gives out medicine.'], false)
            ->getContent();

        // pov.js loads these files itself, with the names that it finds here.
        foreach (['script' => 'pov', 'walk' => 'walk', 'things' => 'things', 'sign' => 'sign', 'shine' => 'shine', 'town' => 'town', 'store' => 'store', 'sound' => 'sound', 'pad' => 'pad'] as $data => $name) {
            $this->assertStringContainsString("data-{$data}=\"" . asset("js/{$name}.js") . '?v=', $page);
            $this->assertFileExists(public_path("js/{$name}.js"));
        }
    }

    public function test_you_can_write_and_draw_on_the_paper_on_the_desk(): void
    {
        $page = $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['data-way="paper"', 'Write or draw', 'class="pov-pad"', '<canvas></canvas>', 'aria-label="Eraser"', 'data-do="undo"', 'data-do="new"', 'class="pov-done"'], false)
            ->getContent();

        // Every pen on the page has its colour in pad.js, and the eraser has none.
        preg_match_all('/data-pen="(\w+)"/', $page, $buttons);
        preg_match('/const PENS = \{(.+?)\}/', file_get_contents(public_path('js/pad.js')), $pens);
        preg_match_all('/(\w+): \'#/', $pens[1], $colours);
        $this->assertSame([...$colours[1], 'rubber'], $buttons[1]);
    }

    public function test_you_can_open_the_drawers_read_the_notebooks_and_move_the_chair(): void
    {
        $page = $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['data-way="drawer"', 'Open the drawer', 'data-way="book"', 'Read the notebook', 'data-way="seat"', 'Move the chair', 'class="pov-turns"', 'data-turn="-1"', 'data-turn="1"'], false)
            ->getContent();

        // Every notebook that things.js has on the shelf has its pages, and no page is for a notebook that is not there.
        preg_match_all('/class="pov-page" data-book="(\w+)"/', $page, $pages);
        preg_match('/const BOOKS = \[(.+?)\n\];/s', file_get_contents(public_path('js/things.js')), $shelf);
        preg_match_all("/'(\w+)'\]/", $shelf[1], $books);
        $this->assertEqualsCanonicalizing(array_unique($books[1]), array_unique($pages[1]));
    }

    public function test_a_sign_invites_to_the_horror_game_and_warns_about_it(): void
    {
        $this->get(route('login'))->assertOk()
            ->assertSee('js/sign.js?v=', false)
            ->assertSee('data-maze="' . route('maze') . '"', false)
            ->assertSee('Enter at your own risk.', false); // for screen readers, because the words on the sign are a picture

        $sign = file_get_contents(public_path('js/sign.js'));
        foreach (['Bored waiting in the queue?', 'HORROR GAME', 'EDUCATIONAL HORROR GAME', 'WARNING', 'ENTER AT YOUR OWN RISK!', 'nightmares', 'do not play this game.'] as $words) {
            $this->assertStringContainsString($words, $sign);
        }
    }

    public function test_every_place_inside_the_clinic_has_its_pictures(): void
    {
        preg_match_all('/data-place="(\w+)"/', $this->get(route('login'))->getContent(), $buttons);
        $this->assertSame(['desk', 'chair', 'nurse', 'walk'], $buttons[1]);

        // What pov.js hangs on the walls: the photo of the team in its frame, and the college logo.
        $this->assertSame([960, 1280], array_slice(getimagesize(public_path('images/clinic/photo.webp')), 0, 2));
        $this->assertFileExists(public_path('images/llcc.webp'));

        $map = json_decode(file_get_contents(public_path('images/clinic/pov.json')), true);
        $size = fn (string $picture) => array_slice(getimagesize(public_path("images/clinic/pov-{$picture}.webp")), 0, 2);

        foreach (array_slice($buttons[1], 0, 3) as $place) {
            foreach (['day', 'dusk', 'night'] as $sky) {
                // The map says where the people who wave and blink belong, so it must fit these pictures.
                $this->assertSame($map['size'], $size("{$place}-{$sky}"));
                $this->assertSame($map[$place]['life'], $size("{$place}-{$sky}-life"));
                [$width, $height] = $size("{$place}-{$sky}-small");
                $this->assertSame($width, $height * 2);
            }
        }
    }

    public function test_you_can_walk_through_the_clinic_under_every_sky(): void
    {
        // Both kinds of files start with a list of what is in them: bytes for each number, numbers for each point, and points.
        $read = function (string $name): array {
            $bytes = gzdecode(file_get_contents(public_path("images/clinic/{$name}.bin")));

            return json_decode(substr($bytes, 4, unpack('V', $bytes)[1]), true);
        };
        $clinic = $read('walk');
        $this->assertSame($clinic['grid'][3] * $clinic['grid'][4], $clinic['lists']['walls'][2]);
        $this->assertCount(27, $clinic['store']['places']); // for the medicines

        foreach (['day', 'dusk', 'night'] as $sky) {
            // Every point of the clinic and of each plant needs its light, or the colours end up in the wrong places.
            $light = $read("walk-{$sky}")['lists'];
            $this->assertSame($clinic['lists']['points'][2], $light['solid'][2]);
            foreach ($clinic['plants'] as $i => $plant) {
                $each = array_sum(array_column($plant['leaves'], 0)) + $plant['wood'];
                $this->assertSame(count($plant['moves']) * $each, $light["plant{$i}"][2]);
            }

            $size = fn (string $picture) => array_slice(getimagesize(public_path("images/clinic/walk-{$sky}-{$picture}")), 0, 2);
            $this->assertSame($clinic['map'], $size('map.webp'));
            $this->assertSame([1024, 32], $size('tone.png'));
            $this->assertSame([512, 512], $size('mirror.webp'));
            $this->assertSame($size('far.webp')[0], 2 * $size('far-small.webp')[0]);
        }
    }

    public function test_the_intro_shows_both_logos_but_never_hides_an_error(): void
    {
        // The college first, then the clinic, and its script before the page itself.
        $this->get(route('login'))->assertOk()
            ->assertSeeInOrder(['id="introTemplate"', 'images/llcc.webp', 'images/logo.svg', 'js/intro.js', 'class="auth"'], false);

        $this->from(route('login'))->followingRedirects()
            ->post(route('login'), ['email' => 'ana@example.com', 'password' => 'wrong'])
            ->assertSee('MediQueue password is incorrect')
            ->assertDontSee('introTemplate', false);
    }

    public function test_an_error_shows_next_to_the_login_it_belongs_to(): void
    {
        // Password: on the password box, with the email kept and the cursor in the box.
        $this->from(route('login'))->followingRedirects()
            ->post(route('login'), ['email' => 'ana@example.com', 'password' => 'wrong'])
            ->assertSeeInOrder(['Continue with Google', 'value="ana@example.com"', 'login-bear is-open', 'MediQueue password is incorrect', 'autofocus'], false);

        // Google: above its button.
        config(['services.google.client_id' => null]);
        $this->followingRedirects()->get(route('google.redirect'))
            ->assertSeeInOrder(['Google login is not set up yet', 'Continue with Google'])
            ->assertDontSee('autofocus');
    }

    public function test_the_page_can_react_before_it_changes(): void
    {
        $nurse = User::factory()->create(['role' => 'nurse', 'password' => Hash::make('correct-password')]);

        $this->postJson(route('login'), ['email' => $nurse->email, 'password' => 'wrong'])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'The email or MediQueue password is incorrect.');
        $this->assertGuest();

        $this->postJson(route('login'), ['email' => $nurse->email, 'password' => 'correct-password'])
            ->assertOk()
            ->assertExactJson(['redirect' => route('nurse.dashboard')]);
        $this->assertAuthenticatedAs($nurse);
    }

    public function test_the_plushie_hides_until_there_is_something_to_say(): void
    {
        $this->get(route('login'))->assertOk()
            ->assertSee('doctor-bear', false)
            ->assertDontSee('login-bear is-open', false);
    }

    public function test_a_login_page_that_was_open_too_long_asks_to_log_in_again(): void
    {
        // Laravel does not check the page token in the testing environment.
        $this->app['env'] = 'local';

        $this->post(route('login'), ['email' => 'ana@example.com', 'password' => 'secret'])
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors(['email' => 'This page was open for too long. Please log in again.'])
            ->assertSessionHasInput('email', 'ana@example.com')
            ->assertSessionMissing('_old_input.password');

        // Scripts get the error itself. For other pages, see NotesAutosaveTest.
        $this->post(route('logout'))->assertStatus(419);
    }
}
