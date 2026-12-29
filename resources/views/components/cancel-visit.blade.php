{{-- The student cancels their own visit. --}}
@props(['visit'])
<form method="POST" action="{{ route('student.appointments.cancel', $visit->id) }}" data-confirm="Cancel this appointment?" data-confirm-text="Your {{ $visit->appointment_date->format('F j') }} visit will be cancelled. You can book again at any time." data-confirm-button="Cancel appointment">
    @csrf
    @method('PATCH')
    <button type="submit" {{ $attributes->class('btn btn-sm') }}>Cancel visit</button>
</form>
