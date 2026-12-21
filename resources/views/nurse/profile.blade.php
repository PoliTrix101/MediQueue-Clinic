@extends('layouts.app')

@php($status = $user->nurse_status ?? 'in')

@section('title', 'My Profile')
@section('subtitle', 'Your account, position and availability')

@section('content')
<section class="card profile-head">
    <x-avatar :name="$user->name" :photo="$user->profile_photo" class="avatar-lg" />
    <div>
        <h2>{{ $user->name }}</h2>
        <p class="muted">{{ $user->nurse_position ?: 'Clinic nurse' }}</p>
    </div>
    <x-availability :value="$status" />
</section>

<div class="split">
    <div class="stack">
        <section class="card">
            <div class="card-head">
                <h2>Availability</h2>
                <p>Students see this before they book or visit</p>
            </div>
            <form action="{{ route('nurse.profile.update') }}" method="POST" class="card-body">
                @csrf
                @method('PUT')
                <div class="form-grid">
                    <fieldset class="field span-all">
                        <legend>Current status</legend>
                        <div class="choices">
                            @foreach(['in' => ['In', 'Available'], 'busy' => ['Busy', 'With a student'], 'out' => ['Out', 'Unavailable']] as $value => [$label, $note])
                                <label class="choice"><input type="radio" name="nurse_status" value="{{ $value }}" @checked(old('nurse_status', $status) === $value)><strong>{{ $label }}</strong><small>{{ $note }}</small></label>
                            @endforeach
                        </div>
                    </fieldset>
                    <div class="field">
                        <label for="nurse_position">Position</label>
                        <select name="nurse_position" id="nurse_position" class="input">
                            <option value="">Select your position</option>
                            @foreach(['Clinic Nurse', 'Head Nurse', 'School Nurse', 'Clinic Assistant'] as $position)
                                <option value="{{ $position }}" @selected(old('nurse_position', $user->nurse_position) === $position)>{{ $position }}</option>
                            @endforeach
                        </select>
                    </div>
                </div>
                <div class="form-actions"><button type="submit" class="btn btn-primary">Update availability</button></div>
            </form>
        </section>

        <section class="card">
            <div class="card-head"><h2>Personal information</h2></div>
            <form action="{{ route('nurse.profile.update') }}" method="POST" enctype="multipart/form-data" class="card-body">
                @csrf
                @method('PUT')
                <div class="form-grid">
                    <div class="field">
                        <label for="name">Full name</label>
                        <input type="text" id="name" name="name" class="input" value="{{ old('name', $user->name) }}" required>
                    </div>
                    <div class="field">
                        <label for="email">Email address</label>
                        <input type="email" id="email" name="email" class="input" value="{{ old('email', $user->email) }}" required>
                    </div>
                    <div class="field span-all">
                        <label for="profile_photo">Profile picture</label>
                        <input type="file" id="profile_photo" name="profile_photo" class="input" accept="image/png,image/jpeg,image/webp">
                        <p class="hint">JPG, PNG or WEBP, up to 2 MB.</p>
                    </div>
                </div>
                <div class="form-actions">
                    @if($user->profile_photo)
                        <button type="submit" form="removePhoto" class="btn btn-danger">Remove picture</button>
                    @endif
                    <button type="submit" class="btn btn-primary">Save changes</button>
                </div>
            </form>
            @if($user->profile_photo)
                <form id="removePhoto" action="{{ route('nurse.profile.photo.remove') }}" method="POST" data-confirm="Remove your profile picture?" data-confirm-button="Remove picture">
                    @csrf
                    @method('DELETE')
                </form>
            @endif
        </section>
    </div>

    <aside class="card">
        <div class="card-head"><h2>Account details</h2></div>
        <dl class="card-body details details-list">
            <x-detail label="Email" :value="$user->email" />
            <x-detail label="Position" :value="$user->nurse_position" />
            <x-detail label="Account role" :value="ucfirst($user->role)" />
            <x-detail label="Member since" :value="$user->created_at?->format('F j, Y')" />
        </dl>
    </aside>
</div>
@endsection
