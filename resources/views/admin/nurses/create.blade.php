@extends('layouts.app')

@section('title', 'New Nurse Account')
@section('subtitle', 'For a nurse who works in the LLCC clinic')

@section('content')
<x-back :href="route('admin.nurses.index')">Back to nurses</x-back>

<div class="split">
    <section class="card">
        <div class="card-head"><h2>Who is the nurse?</h2></div>
        <form method="POST" action="{{ route('admin.nurses.store') }}" class="card-body">
            @csrf
            <div class="form-grid">
                <x-input name="first_name" label="First name" maxlength="100" autocomplete="off" required />
                <x-input name="last_name" label="Last name" maxlength="100" autocomplete="off" required />
                <div class="field">
                    <label for="nurse_position">Position <span class="required" aria-hidden="true">*</span></label>
                    <select id="nurse_position" name="nurse_position" class="input" aria-describedby="nurse_position-hint" required>
                        <option value="">Select a position</option>
                        @foreach($positions as $position)
                            <option value="{{ $position }}" @selected(old('nurse_position') === $position)>{{ $position }}</option>
                        @endforeach
                    </select>
                    <p class="hint" id="nurse_position-hint">The name of the Head Nurse is printed on excuse letters.</p>
                    @error('nurse_position')<p class="field-error">{{ $message }}</p>@enderror
                </div>
                <x-input name="email" label="Email address" type="email" hint="The nurse's own email. They log in with it." autocomplete="off" required />
                <div class="field span-all">
                    <label class="check"><input type="checkbox" name="id_checked" value="1" @checked(old('id_checked')) required> <span>I checked 1 valid ID that shows this person is a nurse of LLCC.</span></label>
                    @error('id_checked')<p class="field-error">{{ $message }}</p>@enderror
                </div>
            </div>
            <div class="form-actions">
                <a href="{{ route('admin.nurses.index') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">Create nurse account</button>
            </div>
        </form>
    </section>

    <aside class="stack">
        <div class="alert alert-warn"><x-icon name="lock" /> <span>A nurse can read the medical records of every student. Make this account only for a real clinic nurse.</span></div>
        <section class="card">
            <div class="card-head"><h2>What happens next</h2></div>
            <ol class="card-body steps">
                <li><strong>You get a temporary password</strong><span>It is shown only once, so write it down.</span></li>
                <li><strong>The nurse logs in</strong><span>With their email and that password.</span></li>
                <li><strong>They set their own password</strong><span>Then they can use the clinic pages.</span></li>
                <li><strong>They mark themselves as In</strong><span>Until then, students see them as Out.</span></li>
            </ol>
        </section>
    </aside>
</div>
@endsection
