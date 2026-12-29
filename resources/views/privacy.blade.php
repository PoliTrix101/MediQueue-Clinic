{{--
    The privacy notice. Keep it true: when MediQueue starts to keep, show or send something new, write it here too.
--}}
@extends('layouts.base')

@section('title', 'Privacy Notice')

@section('body')
<div class="letter-bar">
    <x-back :href="auth()->check() ? route(auth()->user()->dashboardRoute()) : route('login')">Back to MediQueue</x-back>
</div>

<main class="letter notice">
    <header class="letter-head">
        <img src="{{ asset('images/logo.svg') }}?v={{ filemtime(public_path('images/logo.svg')) }}" alt="" class="brand-mark" width="52" height="52">
        <div>
            <strong>{{ config('clinic.school') }}</strong>
            <span>School Clinic</span>
        </div>
    </header>

    <h1>Privacy Notice</h1>
    <p>MediQueue is the appointment and records system of the school clinic. This page tells you what it keeps about you, who can see it and what you can ask for. It follows the Data Privacy Act of 2012 (Republic Act No. 10173).</p>
    <p>If you are under 18, please read this with your parent or guardian before you agree.</p>

    <h2>What we keep</h2>
    <ul>
        <li><strong>About you:</strong> name, school ID, email, course, year level, section or position, and your contact number, birthday, address and photo if you add them.</li>
        <li><strong>People to call:</strong> the names and numbers of your emergency contact and your parent or guardian. Please tell them that you gave their number.</li>
        <li><strong>Your health:</strong> allergies, health conditions, why you came to the clinic, what the nurse found, and the treatment and medicine you got.</li>
        <li><strong>Your visits:</strong> the date and time, and whether you came.</li>
        <li><strong>Your login:</strong> the internet address and browser that you use, while you are logged in and for a short time after that.</li>
        <li><strong>The medicine game:</strong> your scores and the medicines that you got wrong, if you play it.</li>
    </ul>

    <h2>Why we need it</h2>
    <ul>
        <li>To treat you safely, for example to know your allergies before you get medicine.</li>
        <li>To plan visits, send you news about them and write excuse letters.</li>
        <li>To call your family in an emergency.</li>
        <li>To count visits, complaints and medicine for the school. These reports have totals only, and no names.</li>
    </ul>

    <h2>Who can see it</h2>
    <ul>
        <li><strong>You</strong> see your own details, visits and records.</li>
        <li><strong>The clinic nurse</strong> sees everything about your visits and health.</li>
        <li><strong>The MediQueue admin</strong> sees your account, your class, your contacts and your game scores. The admin cannot open your health information or your visits in MediQueue.</li>
        <li><strong>Teachers</strong> see only the excuse letter that you or the nurse gives them. It has your name, school ID, class and the time of the visit, but not the reason.</li>
    </ul>

    <h2>What leaves MediQueue</h2>
    <ul>
        <li><strong>Google</strong> confirms who you are when you choose “Continue with Google”.</li>
        <li><strong>Email:</strong> new students get one email that says their account is ready.</li>
        <li><strong>Text message:</strong> the nurse can text you when your visit is moved to another time.</li>
        <li>In an emergency, the nurse can tell your family, a doctor or a hospital what they need to know to help you.</li>
        <li>Doctor Cat, the chat helper, {{ $usesAi ? 'sends some general questions to an AI service of Cloudflare, without your name or records. MediQueue does not save your chat.' : 'answers inside MediQueue. Your chat is not saved.' }}</li>
    </ul>
    <p>We do not sell your information, and there are no advertisements.</p>

    <h2>How long we keep it</h2>
    <p>MediQueue does not delete records by itself. When you leave the school, the admin can archive your account. You can then no longer log in, but your clinic records are kept.</p>
    <p>MediQueue also makes backups, so that a broken computer does not lose your records. A backup is kept for up to one year, so something that was deleted can still be in a backup for that long.{{ config('backup.copy_to') ? ' A copy that is locked with a password is also kept outside the clinic’s computer.' : '' }}</p>

    <h2>Your rights</h2>
    <p>You can ask to see your information, to correct it, to get a copy of it, to have it blocked or deleted where the law allows, and to take back your permission. You can change most details yourself in My Profile. You can also complain to the National Privacy Commission.</p>

    <h2>Who to ask</h2>
    <p>{{ config('clinic.privacy_contact') }}</p>
</main>
@endsection
