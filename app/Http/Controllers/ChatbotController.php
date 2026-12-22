<?php

namespace App\Http\Controllers;

use App\Services\ClinicChatbot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Answers one message of the student chatbot. Messages are not saved.
class ChatbotController extends Controller
{
    public function __invoke(Request $request, ClinicChatbot $chatbot): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:300'],
            'topic' => ['nullable', Rule::in(config('chatbot.suggestions'))],
            'language' => ['required', Rule::in(array_keys(config('chatbot.languages')))],
        ]);

        $student = $request->user()->student;
        abort_unless($student, 403);

        return response()->json($chatbot->reply(
            $student,
            $validated['message'],
            $validated['topic'] ?? null,
            $validated['language'],
        ));
    }
}
