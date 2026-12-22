{{-- Who the clinic calls for a student, on the nurse and admin student pages. --}}
<section class="card">
    <div class="card-head"><h2>Emergency contact</h2></div>
    <dl class="card-body details">
        <x-detail label="Name" :value="$student->emergency_name" />
        <x-detail label="Relationship" :value="$student->emergency_relationship" />
        <x-detail label="Contact number" :value="$student->emergency_contact" />
    </dl>
</section>

<section class="card">
    <div class="card-head"><h2>Parent / Guardian</h2></div>
    <dl class="card-body details">
        <x-detail label="Name" :value="$student->guardian_name" />
        <x-detail label="Contact number" :value="$student->guardian_contact" />
    </dl>
</section>
