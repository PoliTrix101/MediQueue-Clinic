{{-- Example design. Every sample uses the real components, so it always matches the app. --}}
@extends('layouts.base')

@section('title', 'Design system')

@section('body')
<main class="content">
    <div>
        <h1>MediQueue design example</h1>
        <p class="muted">Every page is built from the parts below. All names and dates are sample data.</p>
    </div>

    <section class="ticket" aria-label="Example ticket">
        <div class="ticket-main">
            <p>Your next visit</p>
            <h2 class="ticket-date">Tuesday, January 12<br>9:30 AM</h2>
            <p>Headache since this morning</p>
            <div class="row"><x-status value="approved" /> <a href="#tables" class="btn btn-sm">View appointment</a></div>
        </div>
        <div class="ticket-stub">
            <span>Your queue number</span>
            <strong>14</strong>
            <span class="small">3 ahead of you</span>
        </div>
    </section>

    <dl class="stats">
        <x-stat label="Waiting" value="6" icon="users" note="Pending appointments" />
        <x-stat label="Today" value="18" icon="calendar" note="Appointments today" />
        <x-stat label="In consultation" value="1" icon="stethoscope" note="Being attended now" />
        <x-stat label="Completed" value="11" icon="check" note="Finished today" />
    </dl>

    <section class="card" id="tables">
        <div class="card-head"><h2>Table</h2><p>Turns into cards on a phone</p></div>
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>Student</th><th>Time</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                    @foreach([
                        ['Ana Cruz', '2024-0118 · BSIT · 2nd Year', '9:00 AM', 'Headache', 'in_consultation', 'Continue'],
                        ['Marco Reyes', '2023-0452 · BSHM · 3rd Year', '9:30 AM', 'Sprained ankle', 'pending', 'Consult'],
                        ['Liza Santos', '2025-0031 · BSED · 1st Year', '8:15 AM', 'Medical certificate', 'completed', 'View'],
                    ] as [$name, $note, $time, $reason, $status, $action])
                        <tr>
                            <td><x-person :name="$name" :note="$note" /></td>
                            <td class="nowrap">{{ $time }}</td>
                            <td class="cell-text">{{ $reason }}</td>
                            <td><x-status :value="$status" /></td>
                            <td><button type="button" @class(['btn btn-sm', 'btn-secondary' => $action === 'View', 'btn-primary' => $action !== 'View'])>{{ $action }}</button></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    </section>

    <div class="halves">
        <section class="card">
            <div class="card-head"><h2>Form</h2></div>
            <div class="card-body stack">
                <x-input name="sample_name" label="Full name" value="Ana Cruz" required />
                <x-input name="sample_contact" label="Contact number" placeholder="09XXXXXXXXX" hint="The clinic uses this to reach you." />
                <fieldset class="field">
                    <legend>Availability</legend>
                    <div class="choices">
                        <label class="choice"><input type="radio" name="sample" checked><strong>In</strong><small>Available</small></label>
                        <label class="choice"><input type="radio" name="sample"><strong>Busy</strong><small>With a student</small></label>
                        <label class="choice"><input type="radio" name="sample"><strong>Out</strong><small>Unavailable</small></label>
                    </div>
                </fieldset>
            </div>
        </section>

        <div class="stack">
            <section class="card">
                <div class="card-head"><h2>Buttons</h2><p>One primary button per area</p></div>
                <div class="card-body row">
                    <button type="button" class="btn btn-primary">Save changes</button>
                    <button type="button" class="btn btn-secondary">Go back</button>
                    <button type="button" class="btn btn-danger">Cancel</button>
                </div>
            </section>
            <section class="card">
                <div class="card-head"><h2>Status</h2><p>Same word and colour on every page</p></div>
                <div class="card-body row">
                    @foreach(['pending', 'approved', 'in_consultation', 'completed', 'cancelled'] as $status)<x-status :value="$status" />@endforeach
                </div>
            </section>
            <div class="alert alert-ok"><x-icon name="check" /> Appointment booked.</div>
            <div class="alert alert-bad"><x-icon name="alert" /> That time is already taken. Pick another one.</div>
        </div>
    </div>

    <section class="card">
        <div class="card-head"><h2>Colours</h2><p>Set once at the top of public/css/mediqueue.css</p></div>
        <div class="card-body tiles">
            @foreach(['brand' => 'Main actions', 'brand-deep' => 'Sidebar', 'ink' => 'Text', 'ground' => 'Page background', 'ok-dot' => 'Success', 'warn-dot' => 'Waiting', 'bad-dot' => 'Problem'] as $token => $use)
                <div class="tile"><span class="avatar" style="background: var(--{{ $token }}); border: 1px solid var(--line)"></span><span>{{ $use }}<br><small class="muted">--{{ $token }}</small></span></div>
            @endforeach
        </div>
    </section>
</main>
@endsection
