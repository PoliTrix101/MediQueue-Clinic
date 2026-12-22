{{-- Emergency contact and parent or guardian, for the sign-up and profile forms. $student is null for a new student. --}}
<h3 class="span-all form-heading">Emergency contact</h3>
<x-input name="emergency_name" label="Name" :value="$student?->emergency_name" maxlength="100" autocomplete="off" required />
<x-input name="emergency_relationship" label="Relationship" :value="$student?->emergency_relationship" maxlength="50" placeholder="e.g. Mother" autocomplete="off" required />
<x-input name="emergency_contact" label="Contact number" :value="$student?->emergency_contact" maxlength="30" placeholder="09XXXXXXXXX" inputmode="tel" autocomplete="off" required />
<h3 class="span-all form-heading">Parent / Guardian</h3>
<x-input name="guardian_name" label="Name" :value="$student?->guardian_name" maxlength="100" autocomplete="off" required />
<x-input name="guardian_contact" label="Contact number" :value="$student?->guardian_contact" maxlength="30" placeholder="09XXXXXXXXX" inputmode="tel" autocomplete="off" required />
