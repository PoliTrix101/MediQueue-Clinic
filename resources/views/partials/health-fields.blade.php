{{-- Allergies and health conditions, for the sign-up and profile forms. $student is null for a new student. --}}
<h3 class="span-all form-heading">Health information</h3>
<p class="hint span-all">The nurse checks this before giving you medicine. Write “None” if you have none. Only you and the clinic nurse can see it in MediQueue. If you would rather tell the nurse yourself, write “Ask me”.</p>
<x-health-inputs :person="$student" :required="! $student?->position" />
