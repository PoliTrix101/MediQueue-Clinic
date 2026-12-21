{{-- Shown one time, right after the admin creates a temporary password. --}}
@if(session('temporary_password'))
    <section class="card handover" aria-label="Login details for the staff member">
        <div class="card-head">
            <h2>Give these login details to the staff member</h2>
            <p>Shown only once</p>
        </div>
        <dl class="card-body details">
            <x-detail label="Email" :value="session('temporary_password')['email']" />
            <x-detail label="Temporary password"><code>{{ session('temporary_password')['password'] }}</code></x-detail>
        </dl>
        <p class="hint">Write it down before you leave this page. The staff member must set their own password at the first login.</p>
    </section>
@endif
