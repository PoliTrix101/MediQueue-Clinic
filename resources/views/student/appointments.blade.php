@extends('layouts.app')

@section('title', 'My Appointments')
@section('subtitle', 'Your requests and their current status')

@section('content')
<section class="card">
    <div class="card-head">
        <h2>Appointment history</h2>
        <a href="{{ route('student.appointments.create') }}" class="btn btn-primary btn-sm"><x-icon name="plus" /> Book appointment</a>
    </div>

    @if($appointments->isEmpty())
        <x-empty icon="calendar" title="No appointments yet">
            <p>You haven't booked a clinic visit. Your requests will show up here.</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr><th>Date</th><th>Service</th><th>Reason</th><th>Status</th><th>Queue no.</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($appointments as $appointment)
                        <tr>
                            <td class="nowrap">
                                <div>
                                    <strong>{{ $appointment->appointment_date->format('M d, Y') }}</strong><br>
                                    <span class="muted">{{ \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A') }}</span>
                                    @if($appointment->rescheduled_from)
                                        <br><span class="small muted">Moved from {{ $appointment->rescheduled_from->format('M d, g:i A') }}</span>
                                        @if($appointment->reschedule_reason)
                                            <br><button type="button" class="link-btn" data-reason="{{ $appointment->reschedule_reason }}" data-reason-title="Message from the nurse">See why</button>
                                        @endif
                                    @endif
                                </div>
                            </td>
                            <td>{{ $appointment->walk_in ? 'Walk-in visit' : ($appointment->service->name ?? 'Clinic consultation') }}</td>
                            <td class="cell-text">
                                <div>
                                    {{ Str::limit($appointment->reason ?: 'No reason provided', 60) }}
                                    @if(mb_strlen((string) $appointment->reason) > 60)
                                        <button type="button" class="link-btn" data-reason="{{ $appointment->reason }}">Read all</button>
                                    @endif
                                </div>
                            </td>
                            <td>
                                <div>
                                    <x-status :value="$appointment->shownStatus()" />
                                    @if($appointment->cancel_reason)
                                        <br><button type="button" class="link-btn" data-reason="{{ $appointment->cancel_reason }}" data-reason-title="Message from the nurse">See why</button>
                                    @endif
                                </div>
                            </td>
                            <td class="num">{{ $appointment->queueTicket->queue_number ?? '—' }}</td>
                            <td>
                                @if($appointment->studentCanCancel())
                                    <form method="POST" action="{{ route('student.appointments.cancel', $appointment->id) }}" data-confirm="Cancel this appointment?" data-confirm-text="Your {{ $appointment->appointment_date->format('F j') }} visit will be cancelled. You can book again at any time." data-confirm-button="Cancel appointment">
                                        @csrf
                                        @method('PATCH')
                                        <button type="submit" class="btn btn-danger btn-sm">Cancel</button>
                                    </form>
                                @elseif($appointment->status === 'completed' && ! auth()->user()->student->position)
                                    <a href="{{ route('student.appointments.letter', $appointment->id) }}" class="btn btn-secondary btn-sm btn-wrap">Excuse letter</a>
                                @else
                                    <span class="muted">No action</span>
                                @endif
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
</section>

<dialog class="dialog" id="textDialog" aria-labelledby="textTitle">
    <h2 id="textTitle">Reason for visit</h2>
    <p></p>
    <div class="form-actions"><button type="button" class="btn btn-secondary" data-close>Close</button></div>
</dialog>
@endsection
