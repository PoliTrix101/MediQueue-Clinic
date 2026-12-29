<?php

namespace App\Services;

use App\Http\Controllers\Concerns\ChecksAppointmentSlots;
use App\Http\Controllers\Concerns\FindsNextVisit;
use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * "Doctor Cat", the chatbot on the student pages.
 *
 * It looks for the keywords in config/chatbot.php and gives a prepared answer
 * from lang/{en,tl,ceb}/chatbot.php, filled with the student's own details.
 * Emergencies and health questions always send the student to the nurse. Only
 * questions that match nothing can go to the optional AI, see ClinicAi.
 */
class ClinicChatbot
{
    use ChecksAppointmentSlots;
    use FindsNextVisit;

    private const TIMES_SHOWN = 6;
    private const DAYS_SHOWN = 3;

    private string $language = 'en';

    public function __construct(private ClinicAi $ai)
    {
    }

    // $topic is given when the student pressed a question button.
    public function reply(Student $student, string $message, ?string $topic = null, string $language = 'en'): array
    {
        $words = $this->normalize($message);
        $this->language = $topic ? $language : ($this->languageOf($words) ?? $language);

        if ($topic) {
            return $this->topic($topic, $student);
        }

        foreach (['crisis', 'emergency'] as $alarm) {
            if ($this->has($words, config("chatbot.{$alarm}"))) {
                return $this->answer($this->say($alarm), urgent: true);
            }
        }

        $unwell = $this->has($words, config('chatbot.symptoms'));
        $topic = collect(config('chatbot.topics'))->search(fn ($topic) => $this->has($words, $topic['keywords']));

        if ($topic) {
            $answer = $this->topic($topic, $student);

            return $unwell ? [...$answer, 'text' => $answer['text'] . "\n\n" . $this->say('see_nurse')] : $answer;
        }

        if ($unwell) {
            return $this->answer($this->say('symptoms'), ['student.appointments.create' => 'book']);
        }

        foreach (config('chatbot.small_talk') as $talk => $keywords) {
            if ($this->has($words, $keywords)) {
                return $this->answer($this->say($talk, ['name' => $student->first_name]), suggest: $talk === 'hello');
            }
        }

        return $this->askAi($student, $message) ?? $this->answer($this->say('unknown'), suggest: true);
    }

    private function askAi(Student $student, string $message): ?array
    {
        $key = 'chatbot-ai:' . $student->id . ':' . today()->toDateString();

        if (! $this->ai->isOn() || RateLimiter::tooManyAttempts($key, config('chatbot.ai.daily_limit'))) {
            return null;
        }

        RateLimiter::hit($key, 86400);
        $text = $this->ai->answer($message, $this->language);

        return $text ? $this->answer($text, note: $this->say('ai_note')) : null;
    }

    /*
    | Answers
    */

    private function topic(string $topic, Student $student): array
    {
        $text = match ($topic) {
            'my_appointment' => $this->myAppointment($student),
            'my_queue' => $this->myQueue($student),
            'nurse' => $this->nurses(),
            'free_times' => $this->freeTimes(),
            'hours' => $this->say('answers.hours', ['days' => app(ClinicSchedule::class)->openDaysText($this->language)] + $this->bookingHours()),
            // Staff have no classes, so they have no excuse letters.
            'letter' => $this->say($student->position ? 'answers.letter_staff' : 'answers.letter'),
            default => $this->say("answers.{$topic}"),
        };

        return $this->answer($text, config("chatbot.topics.{$topic}.links"));
    }

    private function myAppointment(Student $student): string
    {
        ['appointment' => $appointment] = $this->nextVisit($student);

        if (! $appointment) {
            return $this->say('appointment.none');
        }

        return $this->lines(
            $this->say('appointment.next', $this->when($appointment)),
            $this->say("appointment.{$appointment->shownStatus()}"),
            $appointment->rescheduled_from ? $this->say('appointment.moved', ['date' => $appointment->rescheduled_from->format('F j, g:i A')]) : null,
        );
    }

    private function myQueue(Student $student): string
    {
        [
            'appointment' => $appointment,
            'queue' => $queue,
            'currentQueue' => $current,
            'peopleAhead' => $ahead,
            'runningLate' => $late,
        ] = $this->nextVisit($student);

        if (! $queue) {
            return $appointment
                ? $this->say('queue.pending', $this->when($appointment))
                : $this->say('queue.none');
        }

        $turn = $queue->status === 'in_consultation';

        return $this->lines(
            $this->say('queue.number', ['number' => $queue->queue_number, ...$this->when($appointment)]),
            match (true) {
                $appointment->isOnHold() => $this->say('queue.on_hold'),
                $turn => $this->say('queue.turn'),
                $ahead > 0 => $this->say('queue.ahead', ['count' => $ahead]),
                default => $this->say('queue.next'),
            },
            $current && $current->isNot($queue) ? $this->say('queue.serving', ['number' => $current->queue_number]) : null,
            $late ? $this->say('queue.late') : null,
        );
    }

    private function nurses(): string
    {
        $names = fn (string $status) => User::active()->where('role', 'nurse')->where('nurse_status', $status)->orderBy('name')->pluck('name')->implode(', ');
        $now = $names('in');
        $busy = $names('busy');

        $days = $this->nurseAvailability()
            ->filter(fn ($nurses) => $nurses->isNotEmpty())
            ->keys()
            ->take(self::DAYS_SHOWN)
            ->map(fn ($date) => $this->day(Carbon::parse($date)));

        return $this->lines(
            $now ? $this->say('nurse.now', ['names' => $now]) : null,
            $busy ? $this->say('nurse.busy', ['names' => $busy]) : null,
            ! $now && ! $busy ? $this->say('nurse.nobody') : null,
            $days->isEmpty() ? $this->say('nurse.no_days') : $this->say('nurse.days', ['days' => $days->implode('; ')]),
        );
    }

    // The free times of the first day that still has any.
    private function freeTimes(): string
    {
        $booked = $this->bookedTimes();

        foreach ($this->nurseAvailability() as $date => $nurses) {
            $free = $nurses->isEmpty() ? collect() : collect(Appointment::SLOTS)
                ->diff($booked->get($date, []))
                ->map(fn ($time) => Carbon::parse("{$date} {$time}"))
                ->reject(fn ($slot) => $slot->isPast());

            if ($free->isNotEmpty()) {
                $more = $free->count() - self::TIMES_SHOWN;

                return $this->lines(
                    $this->say('free_times.some', [
                        'date' => $this->day(Carbon::parse($date)),
                        'times' => $free->take(self::TIMES_SHOWN)->map(fn ($slot) => $slot->format('g:i A'))->implode(', '),
                    ]),
                    $more > 0 ? $this->say('free_times.more', ['count' => $more]) : null,
                );
            }
        }

        return $this->say('free_times.none');
    }

    // Like "8:00 AM - 11:30 AM", from the times that can be booked.
    private function bookingHours(): array
    {
        [$morning, $afternoon] = collect(Appointment::SLOTS)->partition(fn ($time) => $time < '12:00');

        $range = fn (Collection $slots) => Carbon::parse($slots->first())->format('g:i A')
            . ' - ' . Carbon::parse($slots->last())->addMinutes(Appointment::SLOT_MINUTES)->format('g:i A');

        return ['morning' => $range($morning), 'afternoon' => $range($afternoon)];
    }

    /*
    | Words
    */

    // Small letters without accents or punctuation, with a space on both ends.
    private function normalize(string $text): string
    {
        $text = str_replace("'", '', Str::lower(Str::ascii($text)));
        $text = trim(preg_replace('/[^a-z0-9]+/', ' ', $text));

        // The chatbot's own name is not a question about a doctor.
        return ' ' . str_replace('doctor cat', '', $text) . ' ';
    }

    private function has(string $words, array $keywords): bool
    {
        foreach ($keywords as $keyword) {
            if (str_contains($words, ' ' . (str_ends_with($keyword, '*') ? rtrim($keyword, '*') : "{$keyword} "))) {
                return true;
            }
        }

        return false;
    }

    private function languageOf(string $words): ?string
    {
        $found = collect(config('chatbot.language_words'))
            ->map(fn ($list) => count(array_filter($list, fn ($word) => str_contains($words, " {$word} "))))
            ->filter()
            ->sortDesc();

        return $found->keys()->first();
    }

    private function say(string $key, array $values = []): string
    {
        return trans("chatbot.{$key}", $values, $this->language);
    }

    private function when(Appointment $appointment): array
    {
        return [
            'date' => $this->day($appointment->appointment_date),
            'time' => Carbon::parse($appointment->appointment_time)->format('g:i A'),
        ];
    }

    private function day(Carbon $date): string
    {
        return $date->format('l, F j') . ($date->isToday() ? ' (' . $this->say('today') . ')' : '');
    }

    private function lines(?string ...$lines): string
    {
        return implode("\n", array_filter($lines));
    }

    private function answer(string $text, array $links = [], bool $suggest = false, bool $urgent = false, ?string $note = null): array
    {
        return [
            'text' => $text,
            'note' => $note,
            'urgent' => $urgent,
            'links' => collect($links)->map(fn ($label, $route) => ['label' => $this->say("links.{$label}"), 'url' => route($route)])->values()->all(),
            'suggestions' => $suggest ? $this->suggestions($this->language) : [],
        ];
    }

    // The question buttons, as topic and text.
    public function suggestions(string $language): array
    {
        return collect(config('chatbot.suggestions'))
            ->map(fn ($topic) => ['topic' => $topic, 'text' => trans("chatbot.questions.{$topic}", [], $language)])
            ->all();
    }
}
