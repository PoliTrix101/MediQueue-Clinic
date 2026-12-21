@extends('layouts.app')

@section('title', 'Registration')
@section('subtitle', 'Create accounts for janitors and admin staff who have no LLCC account')

@section('content')
@include('partials.temporary-password')

<div class="split">
    <section class="card">
        <div class="card-head"><h2>New staff account</h2></div>
        <form method="POST" action="{{ route('admin.registration.store') }}" class="card-body">
            @csrf
            <div class="form-grid">
                <x-input name="first_name" label="First name" maxlength="100" autocomplete="off" required />
                <x-input name="last_name" label="Last name" maxlength="100" autocomplete="off" required />
                <div class="field">
                    <label for="position">Position <span class="required" aria-hidden="true">*</span></label>
                    <select id="position" name="position" class="input" required>
                        <option value="">Select a position</option>
                        @foreach($positions as $position)
                            <option value="{{ $position }}" @selected(old('position') === $position)>{{ $position }}</option>
                        @endforeach
                    </select>
                    @error('position')<p class="field-error">{{ $message }}</p>@enderror
                </div>
                <x-input name="student_id" label="Staff ID number" maxlength="50" hint="Copy it from the ID they show you." autocomplete="off" required />
                <x-input name="email" label="Email address" type="email" hint="Their own email, such as Gmail. They log in with it." autocomplete="off" required />
                <x-input name="contact_number" label="Contact number" maxlength="30" placeholder="09XXXXXXXXX" inputmode="tel" autocomplete="off" />
                <div class="field span-all">
                    <label class="check"><input type="checkbox" name="id_checked" value="1" @checked(old('id_checked')) required> <span>I checked 1 valid ID that shows this person is LLCC staff.</span></label>
                    @error('id_checked')<p class="field-error">{{ $message }}</p>@enderror
                </div>
            </div>
            <div class="form-actions"><button type="submit" class="btn btn-primary">Create account</button></div>
        </form>
    </section>

    <aside class="card">
        <div class="card-head"><h2>How it works</h2></div>
        <ol class="card-body steps">
            <li><strong>Check a valid ID</strong><span>It must show that the person is LLCC staff.</span></li>
            <li><strong>Create the account</strong><span>MediQueue makes a temporary password.</span></li>
            <li><strong>Give the login details</strong><span>The staff member logs in with their email and that password.</span></li>
            <li><strong>They set their own password</strong><span>Then they can book visits, the same as students.</span></li>
        </ol>
    </aside>
</div>

<section class="card">
    <div class="card-head">
        <h2>Staff accounts</h2>
        <p>{{ $staff->total() }} total</p>
    </div>

    @if($staff->isEmpty())
        <x-empty icon="users" title="No staff accounts yet"><p>Accounts you create will show up here.</p></x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr><th>Staff</th><th>Staff ID</th><th>Position</th><th>Password</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($staff as $person)
                        <tr>
                            <td><x-person :name="$person->name" :note="$person->user?->email" :photo="$person->profile_photo" /></td>
                            <td class="num">{{ $person->student_id }}</td>
                            <td>{{ $person->position }}</td>
                            <td><x-password-state :temporary="$person->user?->must_change_password" /></td>
                            <td><a href="{{ route('admin.users.show', $person->user_id) }}" class="btn btn-secondary btn-sm">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        {{ $staff->links('partials.pagination') }}
    @endif
</section>
@endsection
