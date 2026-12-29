@extends('layouts.app')

@section('title', 'My Profile')
@section('subtitle', 'Keep your information up to date')

@section('content')
<section class="card profile-head">
    <label class="photo-pick" title="Change photo">
        <x-avatar :name="$student->name" :photo="$student->profile_photo" />
        <span><x-icon name="camera" /></span>
        <input type="file" name="profile_photo" id="profile_photo" form="profileForm" class="sr-only" accept="image/png,image/jpeg,image/webp" aria-label="Change profile photo">
    </label>
    <div>
        <h2>{{ $student->name }}</h2>
        <p class="muted">ID: {{ $student->student_id }}</p>
        <p class="hint" id="uploadStatus" role="status">Select the photo to change it. JPG, PNG or WEBP, up to 2 MB.</p>
    </div>
</section>

<section class="card">
    <div class="card-head"><h2>Personal information</h2></div>
    <form method="POST" action="{{ route('student.profile.update') }}" enctype="multipart/form-data" id="profileForm" class="card-body">
        @csrf
        @method('PUT')
        <div class="form-grid">
            <x-input name="student_id" :label="$student->position ? 'Staff ID' : 'Student ID'" :value="$student->student_id" :hint="$student->position ? 'Your ID cannot be changed here.' : 'Ask the admin if your ID is wrong.'" readonly />
            <x-input name="email" label="Email address" type="email" :value="$student->user?->email" :hint="$student->position ? 'Ask the admin if this must change.' : 'Your email is managed by the school.'" readonly />
            @if($student->position)
                <x-input name="first_name" label="First name" :value="$student->first_name" required />
                <x-input name="last_name" label="Last name" :value="$student->last_name" required />
                <x-input name="position" label="Position" :value="$student->position" readonly />
            @else
                <x-input name="first_name" label="First name" :value="$student->first_name" hint="Ask the admin if your name is wrong." readonly />
                <x-input name="last_name" label="Last name" :value="$student->last_name" readonly />
                <x-input name="course" label="Course" :value="$student->course" placeholder="e.g. Hospitality Management" />
                <x-input name="year_level" label="Year level" :value="$student->year_level" placeholder="e.g. 1st Year" />
                <x-input name="section" label="Section" :value="$student->section" maxlength="50" placeholder="e.g. A" />
            @endif
            <x-input name="contact_number" label="Contact number" :value="$student->contact_number" placeholder="09XXXXXXXXX" inputmode="tel" />
            <x-input name="date_of_birth" label="Date of birth" type="date" :value="$student->date_of_birth?->format('Y-m-d')" />
            <div class="field span-all">
                <label for="address">Address</label>
                <textarea id="address" name="address" class="input">{{ old('address', $student->address) }}</textarea>
                @error('address')<p class="field-error">{{ $message }}</p>@enderror
            </div>
            @include('partials.health-fields')
            @unless($student->position)
                @include('partials.contact-fields')
            @endunless
        </div>
        <div class="form-actions">
            <a href="{{ route('user.dashboard') }}" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary">Save changes</button>
        </div>
    </form>
</section>

<section class="card">
    <div class="card-head">
        <div>
            <h2>Privacy</h2>
            <p>You agreed to the privacy notice on {{ auth()->user()->privacy_agreed_at->format('F j, Y') }}.</p>
        </div>
        <a href="{{ route('privacy') }}" class="btn btn-secondary btn-sm">Read the notice</a>
    </div>
</section>

@if(auth()->user()->role === 'staff')
    <section class="card">
        <div class="card-head">
            <h2>Password</h2>
            <a href="{{ route('password.edit') }}" class="btn btn-secondary btn-sm">Change password</a>
        </div>
    </section>
@endif
@endsection

@push('scripts')
<script>
document.getElementById('profile_photo').addEventListener('change', function () {
    const status = document.getElementById('uploadStatus');
    const file = this.files[0];
    if (!file) return;

    const problem = !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ? 'Please choose a JPG, PNG or WEBP image.'
        : file.size > 2 * 1024 * 1024 ? 'The image must be smaller than 2 MB.' : '';

    status.className = problem ? 'field-error' : 'hint';
    status.textContent = problem || 'Uploading your photo…';
    if (problem) this.value = '';
    else this.form.submit();
});
</script>
@endpush
