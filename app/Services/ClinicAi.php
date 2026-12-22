<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Answers general questions with Cloudflare Workers AI, which has a free daily
 * allowance. Off until CHATBOT_AI=cloudflare is set in .env.
 *
 * Only the typed question is sent. The student's name, appointments and records
 * never leave MediQueue, and ClinicChatbot keeps health questions away from here.
 */
class ClinicAi
{
    public function isOn(): bool
    {
        return config('chatbot.ai.driver') === 'cloudflare'
            && filled(config('chatbot.ai.account'))
            && filled(config('chatbot.ai.token'));
    }

    // Gives null when the AI is off, unreachable or out of its free allowance.
    public function answer(string $question, string $language): ?string
    {
        if (! $this->isOn()) {
            return null;
        }

        $url = sprintf('https://api.cloudflare.com/client/v4/accounts/%s/ai/run/%s', config('chatbot.ai.account'), config('chatbot.ai.model'));

        try {
            $result = Http::withToken(config('chatbot.ai.token'))
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(20)
                ->post($url, [
                    'messages' => [
                        ['role' => 'system', 'content' => $this->instructions($language)],
                        ['role' => 'user', 'content' => $this->withoutPersonalDetails($question)],
                    ],
                    'max_tokens' => 300,
                    'temperature' => 0.2,
                ])
                ->throw()
                ->json('result');
        } catch (Throwable $e) {
            // The question is left out of the log because it can be private.
            Log::warning('Chatbot AI did not answer: ' . $e::class . ' ' . $e->getCode());

            return null;
        }

        // Some models reply with "response", others with "choices" like OpenAI.
        $text = data_get($result, 'response') ?? data_get($result, 'choices.0.message.content');

        if (! is_string($text)) {
            return null;
        }

        $text = trim(str_replace(['**', '`'], '', preg_replace('/<think>.*?<\/think>/s', '', $text)));

        return $text === '' ? null : Str::limit($text, 1000);
    }

    private function instructions(string $language): string
    {
        $facts = collect(trans('chatbot.answers', [], 'en'))->except(['hours', 'letter_staff'])->implode("\n");
        $name = config("chatbot.languages.{$language}");

        return <<<TEXT
        You are Doctor Cat, the friendly helper of MediQueue, the clinic appointment website of a college. You are not a real doctor.
        Reply in {$name}, in at most three short sentences of plain text.
        Only talk about using MediQueue and visiting the school clinic. For any other subject, say politely that you can only help with those.
        Never give medical advice, a diagnosis or the name of a medicine. Tell the student to see the clinic nurse instead.
        Only state facts about the clinic that are written below. If the answer is not there, say you do not know and suggest asking the clinic nurse.
        You cannot book, cancel or change anything, and you cannot see the student's appointments.

        Facts:
        {$facts}
        TEXT;
    }

    // Takes out email addresses, and long numbers such as phone numbers and student IDs.
    private function withoutPersonalDetails(string $question): string
    {
        return preg_replace(['/\S+@\S+/u', '/\+?\d(?:[\s().-]?\d){4,}/'], ['[email]', '[number]'], $question);
    }
}
