{{-- What the nurse must know before treating somebody: red when there is something, yellow while nobody has asked. --}}
@props(['student'])
@if($risks = $student->healthRisks())
    <div class="alert alert-bad health-alert" role="alert">
        <x-icon name="alert" />
        <dl>
            @foreach($risks as $column => $text)
                <div><dt>{{ \App\Models\Student::HEALTH[$column] }}</dt><dd>{{ $text }}</dd></div>
            @endforeach
        </dl>
    </div>
@endif
@if($unknown = $student->healthUnknown())
    <div class="alert alert-warn" role="status"><x-icon name="alert" /> <span><strong>Ask {{ $student->first_name }} about {{ Str::lower(implode(' and ', $unknown)) }} before you give medicine.</strong> {{ count($unknown) > 1 ? 'They are' : 'This is' }} not known yet. Write the answer in the notes below, or “None”.</span></div>
@endif
