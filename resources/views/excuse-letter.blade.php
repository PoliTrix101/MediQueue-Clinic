{{--
    Printable excuse letter for one finished visit. It fits on one A4 page.
    It never shows the reason for the visit or the diagnosis, because teachers read it.
--}}
@extends('layouts.base')

@section('title', 'Excuse Letter - ' . $student->name)

@section('body')
<div class="letter-bar">
    <x-back :href="$back[1]">{{ $back[0] }}</x-back>
    <button type="button" class="btn btn-primary" onclick="window.print()">Print or save as PDF</button>
</div>

<main class="letter">
    <header class="letter-head">
        <img src="{{ asset('images/logo.svg') }}?v={{ filemtime(public_path('images/logo.svg')) }}" alt="" class="brand-mark" width="52" height="52">
        <div>
            <strong>{{ config('clinic.school') }}</strong>
            <span>School Clinic</span>
        </div>
    </header>

    <div class="letter-meta">
        <span>{{ today()->format('F j, Y') }}</span>
        <span>Letter no. {{ $appointment->letterNumber() }}</span>
    </div>

    <h1>Excuse Letter</h1>

    <p>To the Instructor/s concerned:</p>

    <p>
        This is to certify that <strong>{{ $student->name }}</strong>, with student ID
        <strong>{{ $student->student_id }}</strong>@if($student->course || $student->year_level), {{ collect([$student->course, $student->year_level])->filter()->implode(', ') }},@endif
        @if($appointment->walk_in)
            came to the School Clinic and was attended to on
            <strong>{{ $start->format('l, F j, Y') }}</strong>, @if($end)from
            <strong>{{ $start->format('g:i A') }}</strong> to <strong>{{ $end->format('g:i A') }}</strong>.@else
            at <strong>{{ $start->format('g:i A') }}</strong>.@endif
        @else
            had an appointment and was attended to at the School Clinic on
            <strong>{{ $start->format('l, F j, Y') }}</strong>. The appointment was scheduled from
            <strong>{{ $start->format('g:i A') }}</strong> to <strong>{{ $end->format('g:i A') }}</strong>@if($seenAt && $seenUntil), and
            the student was attended to from <strong>{{ $seenAt->format('g:i A') }}</strong> to <strong>{{ $seenUntil->format('g:i A') }}</strong>@elseif($seenAt), and
            the student was attended to at <strong>{{ $seenAt->format('g:i A') }}</strong>@endif.
        @endif
    </p>

    <p>
        We kindly ask that the student be excused from any class missed during this time and not be
        marked absent. Please also allow the student to make up any activity or quiz given while away.
    </p>

    <p>Thank you for your understanding.</p>

    <div class="letter-signatures">
        @foreach(['Head Nurse' => $headNurse, 'Dean' => $dean] as $role => $name)
            <div>
                <span class="letter-line">{{ $name }}</span>
                <strong>{{ $role }}</strong>
                <small>{{ $name ? 'Signature over printed name' : 'Write the name and sign above' }}</small>
            </div>
        @endforeach
    </div>

    <p class="letter-note">
        This letter is valid only when signed by both the Head Nurse and the Dean.<br>
        To check if it is real, give the letter number to the School Clinic.
    </p>
</main>
@endsection
