<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ChatbotTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;
    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        config(['chatbot.ai.driver' => 'off']);
        Http::preventStrayRequests();
        $this->travelTo('2026-03-10 07:00:00'); // a Tuesday
        $this->nurse = User::factory()->create(['role' => 'nurse', 'name' => 'Nurse Joy']);
        $this->user = $this->student('Ana');
    }

    private function student(string $name, array $details = [], string $role = 'user'): User
    {
        $user = User::factory()->create(['role' => $role]);
        Student::create(['user_id' => $user->id, 'student_id' => 'S-' . $user->id, 'first_name' => $name, 'last_name' => 'Cruz', ...self::CONTACTS, ...$details]);

        return $user->refresh();
    }

    private function schedule(string $date, string $status = 'in'): void
    {
        DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => $date, 'status' => $status]);
    }

    private function appointment(User $user, string $time, string $status = 'pending', string $date = '2026-03-10'): Appointment
    {
        $appointment = Appointment::create(['student_id' => $user->student->id, 'appointment_date' => $date, 'appointment_time' => $time, 'status' => 'pending', 'reason' => 'Private reason']);

        if ($status === 'approved') {
            $this->actingAs($this->nurse)->post(route('nurse.appointment.approve', $appointment->id));
        }

        return $appointment;
    }

    private function ask(string $message, array $more = [], ?User $user = null)
    {
        return $this->actingAs($user ?? $this->user)->postJson(route('student.chatbot'), ['message' => $message, 'language' => 'en', ...$more]);
    }

    private function useAi(): void
    {
        config(['chatbot.ai.driver' => 'cloudflare', 'chatbot.ai.account' => 'test-account', 'chatbot.ai.token' => 'test-token', 'chatbot.ai.daily_limit' => 2]);
    }

    public static function questions(): array
    {
        return [
            ['How do I book an appointment?', 'en', 'answers.book'],
            ['Paano mag-book?', 'tl', 'answers.book'],
            ['Unsaon pag-book og appointment', 'ceb', 'answers.book'],
            ['Can I cancel my appointment?', 'en', 'answers.cancel'],
            ['Unsaon pag cancel', 'ceb', 'answers.cancel'],
            ['I want to reschedule', 'en', 'answers.reschedule'],
            ['where do I get my excuse letter', 'en', 'answers.letter'],
            ['paano kumuha ng excuse letter', 'tl', 'answers.letter'],
            ['How do I get a queue number?', 'en', 'answers.queue_help'],
            ["When's my appointment?", 'en', 'appointment.none'],
            ['Kailan ang appointment ko?', 'tl', 'appointment.none'],
            ['Kanus-a akong appointment?', 'ceb', 'appointment.none'],
            ['What is my queue number', 'en', 'queue.none'],
            ['Ano ang queue number ko', 'tl', 'queue.none'],
            ['Pila na ang queue', 'ceb', 'queue.none'],
            ['show my medical history', 'en', 'answers.history'],
            ['Unsa akong tambal sa hilanat?', 'ceb', 'symptoms'],
            ['What medicine should I take for my headache?', 'en', 'symptoms'],
            ['hi, masakit ulo ko', 'tl', 'symptoms'],
            ['Any available slots?', 'en', 'free_times.none'],
            ['Thank you Doctor Cat!', 'en', 'thanks'],
            ["I can't breathe", 'en', 'emergency'],
            ['hindi makahinga ang kaklase ko, may appointment ako', 'tl', 'emergency'],
            ['gusto ko nang mamatay', 'en', 'crisis'],
            ['excuse me, who won the game?', 'en', 'unknown'],
            ['I like painting', 'en', 'unknown'],
        ];
    }

    #[DataProvider('questions')]
    public function test_questions_get_the_right_prepared_answer(string $question, string $language, string $answer): void
    {
        $this->ask($question)->assertOk()->assertJsonPath('text', trans("chatbot.{$answer}", [], $language));
    }

    public function test_every_question_button_is_understood_in_every_language(): void
    {
        foreach (array_keys(config('chatbot.languages')) as $language) {
            foreach (config('chatbot.suggestions') as $topic) {
                $question = trans("chatbot.questions.{$topic}", [], $language);

                $pressed = $this->ask($question, ['topic' => $topic, 'language' => $language])->assertOk()->json('text');
                $typed = $this->ask($question, ['language' => $language])->assertOk()->json('text');

                $this->assertSame($pressed, $typed, "{$language}: {$question}");
            }

            $this->travel(2)->minutes(); // only 30 questions a minute are allowed
        }
    }

    public function test_the_three_languages_have_the_same_answers_and_blanks(): void
    {
        $blanks = fn (string $text) => collect(preg_match_all('/:[a-z]+/', $text, $found) ? $found[0] : [])->unique()->sort()->values()->all();
        $english = Arr::dot(trans('chatbot', [], 'en'));

        foreach (['tl', 'ceb'] as $language) {
            $other = Arr::dot(trans('chatbot', [], $language));
            $this->assertSame(array_keys($english), array_keys($other));

            foreach ($english as $key => $text) {
                $this->assertSame($blanks($text), $blanks($other[$key]), "{$language}: {$key}");
            }
        }
    }

    public function test_it_tells_only_the_students_own_appointment_and_queue(): void
    {
        $this->schedule('2026-03-10');
        $this->appointment($this->student('Ben'), '09:00', 'approved');
        $mine = $this->appointment($this->user, '10:00');

        $this->assertStringContainsString('no queue number yet', $this->ask('my queue number')->json('text'));
        $this->assertStringContainsString('pending', $this->ask('when is my appointment')->json('text'));

        $this->actingAs($this->nurse)->post(route('nurse.appointment.approve', $mine->id));

        $text = $this->ask('when is my appointment')->json('text');
        $this->assertStringContainsString('Tuesday, March 10 (today) at 10:00 AM', $text);
        $this->assertStringContainsString('approved', $text);
        $this->assertStringNotContainsString('Private reason', $text);

        $text = $this->ask('my queue number')->json('text');
        $this->assertStringContainsString('Your queue number is ' . $mine->queueTicket->queue_number, $text);
        $this->assertStringContainsString('Students ahead of you: 1.', $text);
        $this->assertStringNotContainsString('Ben', $text);
    }

    public function test_it_knows_the_nurses_and_the_free_times(): void
    {
        $this->schedule('2026-03-10', 'out');
        $this->schedule('2026-03-11');
        $this->appointment($this->student('Ben'), '08:00', date: '2026-03-11');

        $text = $this->ask('Is the nurse here?')->json('text');
        $this->assertStringContainsString('Available right now: Nurse Joy', $text);
        $this->assertStringContainsString('Next days with a nurse: Wednesday, March 11.', $text);

        $text = $this->ask('what times are free?', ['topic' => 'free_times'])->json('text');
        $this->assertStringContainsString('Wednesday, March 11: 8:30 AM, 9:00 AM', $text);
        $this->assertStringContainsString('There are 8 more', $text);

        $this->assertStringContainsString('8:00 AM - 11:30 AM and 1:00 PM - 5:00 PM', $this->ask('clinic hours')->json('text'));
    }

    public function test_a_sick_student_who_asks_about_booking_is_also_sent_to_the_nurse(): void
    {
        $text = $this->ask('how do I book, I have a fever')->json('text');

        $this->assertStringContainsString('Submit request', $text);
        $this->assertStringContainsString('talk to the clinic nurse', $text);
    }

    public function test_only_students_and_staff_have_the_chatbot(): void
    {
        $this->actingAs($this->user)->get(route('user.dashboard'))->assertSee('doctor-cat')->assertSee('js/chatbot.js');

        $staff = $this->student('Lito', ['position' => 'Janitor'], 'staff');
        $this->actingAs($staff)->get(route('user.dashboard'))->assertSee('js/chatbot.js');
        $this->ask('excuse letter', user: $staff)->assertJsonPath('text', trans('chatbot.answers.letter_staff'));

        $this->actingAs($this->nurse)->get(route('nurse.dashboard'))->assertDontSee('js/chatbot.js');
        $this->ask('hello', user: $this->nurse)->assertForbidden();
        auth()->logout();
        $this->postJson(route('student.chatbot'), ['message' => 'hello', 'language' => 'en'])->assertUnauthorized();
    }

    public function test_bad_input_is_refused(): void
    {
        $this->ask('')->assertUnprocessable();
        $this->ask(str_repeat('a', 301))->assertUnprocessable();
        $this->ask('hello', ['topic' => 'secret'])->assertUnprocessable();
        $this->ask('hello', ['language' => 'xx'])->assertUnprocessable();
    }

    public function test_ai_answers_only_what_has_no_prepared_answer(): void
    {
        $this->useAi();
        Http::fake(['api.cloudflare.com/*' => Http::response(['success' => true, 'result' => ['choices' => [['message' => ['content' => '**Yes**, you can.']]]]])]);

        $this->ask('What medicine is good for my cough?');
        $this->ask("I can't breathe");
        $this->ask('How do I book?');
        Http::assertNothingSent();

        $this->ask('May I bring a classmate? I am ana@llcc.edu.ph, 0917 123 4567')
            ->assertJsonPath('text', 'Yes, you can.')->assertJsonPath('note', trans('chatbot.ai_note'));

        Http::assertSent(function ($request) {
            $sent = $request->body();

            return $request->hasHeader('Authorization', 'Bearer test-token')
                && str_contains($request->url(), '/accounts/test-account/ai/run/')
                && str_contains($sent, 'bring a classmate')
                && ! str_contains($sent, 'ana@') && ! str_contains($sent, '4567') && ! str_contains($sent, 'Cruz');
        });
    }

    public function test_the_chatbot_still_answers_when_the_ai_fails_or_the_daily_limit_is_reached(): void
    {
        $this->useAi();
        Http::fake(['api.cloudflare.com/*' => Http::sequence()
            ->push(['success' => false, 'errors' => [['message' => 'limit']]], 429)
            ->push(['result' => ['response' => 'Sure.']])]);

        $this->ask('May I bring a classmate?')->assertOk()->assertJsonPath('text', trans('chatbot.unknown'));
        $this->ask('May I bring a classmate?')->assertJsonPath('text', 'Sure.');
        $this->ask('May I bring a classmate?')->assertJsonPath('text', trans('chatbot.unknown'));
        Http::assertSentCount(2);
    }

    public function test_a_missed_visit_does_not_hide_the_new_one(): void
    {
        $this->schedule('2026-03-10');
        $this->appointment($this->user, '08:00', 'approved');
        $new = $this->appointment($this->user, '14:00', 'approved');

        $this->travelTo('2026-03-10 10:00:00');
        foreach (["When's my appointment?", 'What is my queue number'] as $question) {
            $text = $this->ask($question)->assertOk()->json('text');
            $this->assertStringContainsString('2:00 PM', $text);
            $this->assertStringNotContainsString('8:00 AM', $text);
        }

        $this->travelTo('2026-03-10 14:00:00');
        $this->actingAs($this->nurse)->get(route('nurse.consultation', $new->id))->assertOk();
        $this->assertStringContainsString(trans('chatbot.queue.turn', [], 'en'), $this->ask('What is my queue number')->json('text'));
    }
}
