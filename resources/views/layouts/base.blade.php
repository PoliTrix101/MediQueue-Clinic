<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title', 'MediQueue') - MediQueue</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}?v={{ filemtime(public_path('favicon.ico')) }}" sizes="32x32">
    <link rel="icon" href="{{ asset('favicon.svg') }}?v={{ filemtime(public_path('favicon.svg')) }}" type="image/svg+xml">
    {{-- The file time in the link makes browsers fetch the file again after a change. --}}
    <link rel="stylesheet" href="{{ asset('css/mediqueue.css') }}?v={{ filemtime(public_path('css/mediqueue.css')) }}">
</head>
<body>
    @yield('body')

    <dialog class="dialog" id="confirmDialog" aria-labelledby="confirmTitle">
        <h2 id="confirmTitle"></h2>
        <p></p>
        <div class="field form-gap" id="confirmNote" hidden>
            <label for="confirmNoteText">Message to the student</label>
            <textarea id="confirmNoteText" class="input" maxlength="255" placeholder="Optional, e.g. The nurse has an emergency meeting"></textarea>
        </div>
        <div class="form-actions">
            <button type="button" class="btn btn-secondary" data-close>Go back</button>
            <button type="button" class="btn btn-danger-solid" data-yes></button>
        </div>
    </dialog>

    <script src="{{ asset('js/mediqueue.js') }}?v={{ filemtime(public_path('js/mediqueue.js')) }}"></script>
    @stack('scripts')
</body>
</html>
