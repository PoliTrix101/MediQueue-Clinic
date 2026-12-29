{{-- Shown one time, right after the admin creates a temporary password. $receiver: who gets it. --}}
@php($receiver ??= 'staff member')
@if(session('temporary_password'))
    <section class="card handover" aria-label="Login details for the {{ $receiver }}">
        <div class="card-head">
            <h2>Give these login details to the {{ $receiver }}</h2>
            <p>Shown only once</p>
        </div>
        <dl class="card-body details">
            <x-detail label="Email" :value="session('temporary_password')['email']" />
            <x-detail label="Temporary password"><code>{{ session('temporary_password')['password'] }}</code></x-detail>
        </dl>
        <p class="hint">Write it down before you leave this page. The {{ $receiver }} must set their own password at the first login.</p>
    </section>
@endif
