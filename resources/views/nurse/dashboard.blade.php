@extends('layouts.app')

@section('title', 'Dashboard')
@section('subtitle', now()->format('l, F j, Y'))

@section('content')
<dl class="stats">
    <x-stat label="Needs approval" :value="$waitingStudents" icon="clock" note="Pending requests" />
    <x-stat label="Today" :value="$todayAppointmentsCount" icon="calendar" note="Booked and walk-in visits" />
    <x-stat label="In consultation" :value="$inConsultation" icon="stethoscope" note="Being attended now" />
    <x-stat label="Completed" :value="$completed" icon="check" note="All time" />
</dl>

@include('nurse.schedule-alerts')

@if($leftOpen)
    <div class="alert alert-warn" role="status"><x-icon name="clock" /> <span><strong>{{ $leftOpen }} {{ $leftOpen === 1 ? 'visit from a past day is' : 'visits from past days are' }} still open.</strong> If the student came, finish the notes. If not, mark it as a no-show. <a href="{{ route('nurse.consultations') }}">Open the list</a></span></div>
@endif

@if($expired || $expiring || $low)
    <div @class(['alert stock-alert', $expired ? 'alert-bad' : 'alert-warn']) role="status">
        <x-icon name="pill" />
        <div>
            <strong>Check the storage</strong>
            <ul>
                @if($expired)<li><a href="{{ route('nurse.storage', ['status' => 'expired']) }}">{{ $expired }} expired</a> Do not give {{ $expired === 1 ? 'it' : 'these' }} to patients.</li>@endif
                @if($expiring)<li><a href="{{ route('nurse.storage', ['status' => 'expiring']) }}">{{ $expiring }} expiring soon</a> Within {{ \App\Models\StorageItem::EXPIRES_SOON_DAYS }} days.</li>@endif
                @if($low)<li><a href="{{ route('nurse.storage', ['status' => 'low']) }}">{{ $low }} low or out of stock</a> Time to ask for more.</li>@endif
            </ul>
        </div>
    </div>
@endif

<section class="card">
    <div class="card-head">
        <h2>Today's visits</h2>
        <div class="row">
            <a href="{{ route('nurse.walk-in.create') }}" class="btn btn-primary btn-sm"><x-icon name="plus" /> New walk-in</a>
            <a href="{{ route('nurse.queue') }}" class="btn btn-secondary btn-sm">View full queue</a>
        </div>
    </div>
    @include('nurse.appointment-table', [
        'appointments' => $todayAppointments,
        'numbered' => true,
        'emptyTitle' => 'No visits today',
        'emptyText' => 'Students who book for today or walk in will show up here.',
    ])
</section>

<section class="card">
    <div class="card-head"><h2>Quick actions</h2></div>
    <div class="card-body tiles">
        <a href="{{ route('nurse.consultations') }}" class="tile"><x-icon name="stethoscope" /> Start a consultation</a>
        <a href="{{ route('nurse.students') }}" class="tile"><x-icon name="users" /> Find a student</a>
        <a href="{{ route('nurse.clinic.records') }}" class="tile"><x-icon name="record" /> Clinic records</a>
        <a href="{{ route('nurse.storage') }}" class="tile"><x-icon name="pill" /> Medicine and supplies</a>
        <a href="{{ route('nurse.schedule') }}" class="tile"><x-icon name="clock" /> Set my schedule</a>
    </div>
</section>
@endsection
