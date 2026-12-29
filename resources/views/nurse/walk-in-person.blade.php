{{-- Who somebody without an account is. $person: the values so far, as an array. --}}
<x-input name="first_name" label="First name" :value="$person['first_name'] ?? null" maxlength="100" autocomplete="off" required />
<x-input name="last_name" label="Last name" :value="$person['last_name'] ?? null" maxlength="100" autocomplete="off" required />
<x-input name="student_id" label="ID number" :value="$person['student_id'] ?? null" maxlength="50" autocomplete="off" hint="No ID with them? Write something like “unknown 1”, and correct it later on their profile." required />
<div class="field">
    <label for="position">Student or staff</label>
    <select id="position" name="position" class="input">
        <option value="">Student</option>
        @foreach(\App\Http\Controllers\Admin\RegistrationController::POSITIONS as $position)
            <option @selected(old('position', $person['position'] ?? null) === $position)>{{ $position }}</option>
        @endforeach
    </select>
    @error('position')<p class="field-error">{{ $message }}</p>@enderror
</div>
<x-class-inputs :person="$person" />
<x-input name="contact_number" label="Contact number (optional)" type="tel" :value="$person['contact_number'] ?? null" maxlength="30" autocomplete="off" />
