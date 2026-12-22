{{--
    Table shared by the dashboard, queue, appointments and consultations pages.
    $appointments, $emptyTitle, $emptyText, $numbered (optional), $canManage (optional: adds Reschedule and Cancel)
--}}
@if($appointments->isEmpty())
    <x-empty icon="calendar" :title="$emptyTitle"><p>{{ $emptyText }}</p></x-empty>
@else
    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr>
                    @if($numbered ?? false)<th>Queue no.</th>@endif
                    <th>Student</th>
                    <th>Date</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                @foreach($appointments as $appointment)
                    @php
                        $note = collect([
                            $appointment->student_number ?? 'No ID',
                            $appointment->position ?? null,
                            $appointment->course ?? null,
                            $appointment->year_level ?? null,
                        ])->filter()->implode(' · ');
                    @endphp
                    <tr>
                        @if($numbered ?? false)<td class="num">{{ $appointment->queue_number ?? '—' }}</td>@endif
                        <td><x-person :name="$appointment->first_name . ' ' . $appointment->last_name" :note="$note" /></td>
                        <td class="nowrap"><div><strong>{{ $appointment->appointment_time ? \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A') : '—' }}</strong><br><span class="muted">{{ \Carbon\Carbon::parse($appointment->appointment_date)->format('M d, Y') }}</span></div></td>
                        <td class="cell-text" title="{{ $appointment->reason }}">{{ Str::limit($appointment->reason ?: 'No reason provided', 80) }}</td>
                        <td><x-status :value="$appointment->status" /></td>
                        <td>
                            <div class="row">
                                @if($appointment->status === 'cancelled')
                                    <span class="muted">No action</span>
                                @elseif($appointment->status === 'completed')
                                    <a href="{{ route('nurse.consultation', $appointment->id) }}" class="btn btn-secondary btn-sm">View</a>
                                    @if(! $appointment->position)
                                        <a href="{{ route('nurse.appointment.letter', $appointment->id) }}" class="btn btn-secondary btn-sm btn-wrap">Excuse letter</a>
                                    @endif
                                @elseif($appointment->status === 'pending')
                                    @if($appointment->appointment_date >= today()->toDateString())
                                        <form method="POST" action="{{ route('nurse.appointment.approve', $appointment->id) }}">
                                            @csrf
                                            <button type="submit" class="btn btn-primary btn-sm">Approve</button>
                                        </form>
                                    @elseif(! ($canManage ?? false))
                                        <span class="muted">Date passed</span>
                                    @endif
                                @else
                                    <a href="{{ route('nurse.consultation', $appointment->id) }}" class="btn btn-primary btn-sm">{{ $appointment->status === 'in_consultation' ? 'Continue' : 'Consult' }}</a>
                                @endif

                                @if(($canManage ?? false) && in_array($appointment->status, \App\Models\Appointment::ACTIVE, true))
                                    <a href="{{ route('nurse.appointment.reschedule', $appointment->id) }}" class="btn btn-secondary btn-sm">Reschedule</a>
                                    <form method="POST" action="{{ route('nurse.appointment.cancel', $appointment->id) }}" data-confirm="Cancel this appointment?" data-confirm-text="The student will see it as cancelled." data-confirm-button="Cancel appointment">
                                        @csrf
                                        <button type="submit" class="btn btn-danger btn-sm">Cancel</button>
                                    </form>
                                @endif
                            </div>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
@endif
