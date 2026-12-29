@extends('layouts.app')

@php
    $isDone = $appointment->status === 'completed';
    $illnessLabels = \App\Models\ClinicRecord::NOTES['illness'];
    $injuryLabels = \App\Models\ClinicRecord::NOTES['injury'];
@endphp

@section('title', 'Consultation')
@section('subtitle', 'Record the visit for this student')

@section('content')
<x-back :href="route('nurse.consultations')">Back to consultations</x-back>

@if($isBack)
    <div class="alert" role="status"><x-icon name="undo" /> <span><strong>Back to {{ $appointment->first_name }}.</strong> The visit is not on hold any more, and your notes are here again.</span></div>
@endif

{{-- Not on a finished visit: that page only corrects what was written then. --}}
@if($student && ! $isDone)
    <x-health-alert :student="$student" />
@endif

<div class="split">
    <section class="card">
        {{-- It stays in view, because an emergency can come while the nurse is far down the form. --}}
        <div @class(['card-head', 'card-head-stays' => ! $isDone])>
            <h2>Consultation notes</h2>
            <div class="row">
                <span class="save-status" data-save-status role="status">@unless($isDone)Notes save by themselves @endunless</span>
                <x-status :value="$appointment->status" />
                @if(! $isDone)
                    {{-- Not a submit button: it is the first one, so Enter in a text box would press it. --}}
                    <button type="button" class="btn btn-danger-solid btn-sm" form="visitForm" data-send-to="{{ route('nurse.consultation.hold', $appointment->id) }}" title="Saves your notes, puts this visit on hold and opens New Walk-in"><x-icon name="alert" /> Emergency</button>
                @endif
            </div>
        </div>
        <form action="{{ route('nurse.consultation.complete', $appointment->id) }}" method="POST" id="visitForm" class="card-body visit-form"
            data-login-check="{{ route('nurse.consultation.draft', $appointment->id) }}" @unless($isDone) data-autosave @endunless @if($errors->any()) data-unsaved @endif
            data-confirm="{{ $isDone ? 'Save changes to this record?' : 'Complete this consultation?' }}"
            data-confirm-text="{{ $isDone ? 'The old version stays in the history of this record, with your name.' : 'The notes will be saved to the student\'s clinic record.' }}"
            data-confirm-button="{{ $isDone ? 'Save changes' : 'Complete consultation' }}" data-confirm-safe>
            @csrf
            {{-- mediqueue.css shows .for-illness or .for-injury to match the reason picked here. --}}
            <div class="form-grid">
                <fieldset class="field span-all">
                    <legend>Reason for visit</legend>
                    <div class="choices">
                        @foreach(['illness' => ['Illness', 'Feeling sick'], 'injury' => ['Injury', 'Accident or wound']] as $value => [$label, $note])
                            <label class="choice"><input type="radio" name="visit_type" value="{{ $value }}" @checked(old('visit_type', $clinicRecord?->visit_type ?? $appointment->visit_type ?? 'illness') === $value)><strong>{{ $label }}</strong><small>{{ $note }}</small></label>
                        @endforeach
                    </div>
                    @error('visit_type')<p class="field-error">{{ $message }}</p>@enderror
                </fieldset>
                <x-input name="time_in" label="Time in" type="time" :value="$timeIn" />
                <x-input name="time_out" label="Time out" type="time" :value="$clinicRecord?->time_out ? substr($clinicRecord->time_out, 0, 5) : null" />

                <h3 class="span-all form-heading"><span class="for-illness">Illness details</span><span class="for-injury">Injury details</span></h3>
                {{-- The same boxes serve both reasons, so changing the reason never loses what was typed. --}}
                @foreach([
                    ['symptoms', 'symptoms'],
                    ['diagnosis', 'assessment'],
                    ['treatment', 'treatment'],
                    ['medicine_given', 'medicine_given'],
                    ['notes', 'notes'],
                ] as [$field, $column])
                    {{-- Right before the treatment and the medicine. They are saved to the profile, for the next visits too. --}}
                    @if($field === 'treatment' && $student && ! $isDone)
                        <x-health-inputs :person="$student" flag />
                    @endif
                    @if($field === 'treatment')
                        <x-from-storage :items="$storage" :$given :$taken :$removed />
                    @endif
                    <div @class(['field', 'for-illness' => $field === 'medicine_given'])>
                        <label for="{{ $field }}">
                            @if($field === 'medicine_given')
                                Other medication, not from storage
                            @elseif($illnessLabels[$column] === ($injuryLabels[$column] ?? $illnessLabels[$column]))
                                {{ $illnessLabels[$column] }}
                            @else
                                <span class="for-illness">{{ $illnessLabels[$column] }}</span><span class="for-injury">{{ $injuryLabels[$column] }}</span>
                            @endif
                            @if(in_array($field, ['symptoms', 'treatment'], true))<span class="required" aria-hidden="true">*</span>@endif
                        </label>
                        <textarea id="{{ $field }}" name="{{ $field }}" class="input" @required(in_array($field, ['symptoms', 'treatment'], true))>{{ old($field, $clinicRecord?->$column) }}</textarea>
                        @error($field)<p class="field-error">{{ $message }}</p>@enderror
                    </div>
                @endforeach

                <h3 class="span-all form-heading"><span class="for-illness">Vital signs</span><span class="for-injury">General observations</span></h3>
                <div class="field for-injury">
                    <label for="conscious_state">Conscious state</label>
                    <select id="conscious_state" name="conscious_state" class="input">
                        <option value="">Select</option>
                        @foreach(\App\Models\ClinicRecord::CONSCIOUS_STATES as $state)
                            <option @selected(old('conscious_state', $clinicRecord?->conscious_state) === $state)>{{ $state }}</option>
                        @endforeach
                    </select>
                    @error('conscious_state')<p class="field-error">{{ $message }}</p>@enderror
                </div>
                <div class="for-illness"><x-input name="temperature" label="Temperature (°C)" type="number" :value="$clinicRecord?->temperature" min="30" max="45" step="0.1" placeholder="36.5" /></div>
                <x-input name="pulse_rate" label="Pulse rate (per minute)" type="number" :value="$clinicRecord?->pulse_rate" min="0" max="300" placeholder="80" />
                <x-input name="respiration_rate" label="Respiration rate (per minute)" type="number" :value="$clinicRecord?->respiration_rate" min="0" max="100" placeholder="16" />
                <div class="for-illness"><x-input name="blood_pressure" label="Blood pressure" :value="$clinicRecord?->blood_pressure" maxlength="7" pattern="\d{2,3}/\d{2,3}" title="Write it like 120/80" placeholder="120/80" autocomplete="off" /></div>
                <div class="for-illness"><x-input name="spo2" label="SpO2 (%)" type="number" :value="$clinicRecord?->spo2" min="0" max="100" placeholder="98" /></div>
                @foreach(['pulse_quality' => 'Pulse', 'respiration_quality' => 'Respiration', 'skin' => 'Skin'] as $field => $label)
                    <x-checks class="span-all for-injury" :name="$field" :label="$label" :options="\App\Models\ClinicRecord::CHECKS[$field]" :selected="$clinicRecord?->$field" />
                @endforeach

                <h3 class="span-all form-heading">After the visit</h3>
                <x-checks class="span-all for-illness" name="disposition" label="Disposition" :options="\App\Models\ClinicRecord::CHECKS['disposition']" :selected="$clinicRecord?->disposition" />
                <div class="for-illness if-sent-home"><x-input name="accompanied_by" label="Accompanied home by" :value="$clinicRecord?->accompanied_by" maxlength="100" autocomplete="off" /></div>
                <fieldset class="field span-all for-injury">
                    <legend>Parents notified</legend>
                    <div class="checks">
                        @foreach(['1' => 'Yes', '0' => 'No'] as $value => $label)
                            <label class="check"><input type="radio" name="parents_notified" value="{{ $value }}" @checked((string) old('parents_notified', $clinicRecord?->parents_notified === null ? '' : (int) $clinicRecord->parents_notified) === (string) $value)> {{ $label }}</label>
                        @endforeach
                    </div>
                </fieldset>
                <x-checks class="span-all for-injury" name="referred_to" label="Referred to" :options="\App\Models\ClinicRecord::CHECKS['referred_to']" :selected="$clinicRecord?->referred_to" />
            </div>
            <div class="form-actions">
                <a href="{{ route('nurse.consultations') }}" class="btn btn-secondary">Back</a>
                <button type="submit" class="btn btn-primary">{{ $isDone ? 'Save changes' : 'Complete consultation' }}</button>
            </div>
        </form>
    </section>

    <aside class="card">
        <div class="card-head">
            <x-person :name="$appointment->first_name . ' ' . $appointment->last_name" :note="'ID: ' . ($appointment->student_number ?? '—')" />
        </div>
        <dl class="card-body details details-list">
            <x-detail label="Reason for visit" :value="$appointment->reason" />
            <x-detail :label="$appointment->walk_in ? 'Walked in' : 'Appointment'" :value="\Carbon\Carbon::parse($appointment->appointment_date)->format('F j, Y') . ', ' . \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A')" />
            @if($appointment->position)
                <x-detail label="Position" :value="$appointment->position" />
            @else
                <x-detail label="Course" :value="$appointment->course" />
                <x-detail label="Year level" :value="$appointment->year_level" />
                <x-detail label="Section" :value="$appointment->section" />
            @endif
            <x-detail label="Contact number" :value="$appointment->contact_number" />
            @unless($appointment->position)
                <x-detail label="Emergency contact" :value="implode(', ', array_filter([$appointment->emergency_name, $appointment->emergency_relationship, $appointment->emergency_contact]))" />
                <x-detail label="Parent / Guardian" :value="implode(', ', array_filter([$appointment->guardian_name, $appointment->guardian_contact]))" />
            @endunless
            @unless($appointment->user_id)
                <x-detail label="Account"><a href="{{ route('nurse.students.show', $appointment->actual_student_id) }}">No account yet</a></x-detail>
            @endunless
        </dl>
    </aside>
</div>
@endsection
