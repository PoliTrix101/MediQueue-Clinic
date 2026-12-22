{{--
    "Doctor Cat", the chatbot button and window on student and staff pages.
    Words: config/chatbot.php and lang/{en,tl,ceb}/chatbot.php. Behaviour: js/chatbot.js.
--}}
@props(['student'])
@php
    $languages = config('chatbot.languages');
    $start = collect($languages)->map(fn ($name, $code) => [
        'bubble' => trans('chatbot.bubble', ['name' => $student->first_name], $code),
        'hello' => trans('chatbot.hello', ['name' => $student->first_name], $code),
        'suggestions' => app(\App\Services\ClinicChatbot::class)->suggestions($code),
    ]);
@endphp

<div class="chatbot" data-student="{{ $student->id }}" data-url="{{ route('student.chatbot') }}" data-token="{{ csrf_token() }}" data-start="{{ $start->toJson() }}">
    <button type="button" class="chatbot-button" aria-label="Ask Doctor Cat" aria-controls="chatbot" aria-expanded="false">
        <x-doctor-cat />
    </button>
    {{-- Shown for a moment by the script. Screen readers already have the button. --}}
    <div class="chatbot-bubble" aria-hidden="true" hidden></div>

    <section class="chatbot-window" id="chatbot" aria-label="Doctor Cat chat" hidden>
        <header class="chatbot-head">
            <x-doctor-cat head />
            <div>
                <h2>Doctor Cat</h2>
                <p>MediQueue helper, not a real doctor</p>
            </div>
            <button type="button" class="chatbot-close" aria-label="Close chat"><x-icon name="plus" /></button>
        </header>

        <div class="chatbot-languages" role="group" aria-label="Language">
            @foreach($languages as $code => $name)
                <button type="button" data-language="{{ $code }}" aria-pressed="{{ $loop->first ? 'true' : 'false' }}">{{ $name }}</button>
            @endforeach
        </div>

        <div class="chatbot-main">
            <div class="chatbot-log" role="log" tabindex="0" aria-label="Messages"></div>
            {{-- Doctor Cat's own space. She stays here while the messages scroll. --}}
            <div class="chatbot-stage" aria-hidden="true"><x-doctor-cat /></div>
        </div>

        <form class="chatbot-form">
            <label for="chatbotMessage" class="sr-only">Your question</label>
            <input type="text" id="chatbotMessage" class="input" maxlength="300" autocomplete="off" placeholder="Type your question" required>
            <button type="submit" class="btn btn-primary" aria-label="Send"><x-icon name="send" /></button>
        </form>
        <p class="chatbot-foot">
            Emergency? Go to the clinic now or call 911.
            @if(app(\App\Services\ClinicAi::class)->isOn())
                Some answers use an online AI, so do not type private details.
            @endif
        </p>
    </section>
</div>

@push('scripts')
    <script src="{{ asset('js/chatbot.js') }}?v={{ filemtime(public_path('js/chatbot.js')) }}"></script>
@endpush
