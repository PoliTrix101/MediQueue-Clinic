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

                        // The rows are plain query results. This gives them the rules of the model.
                        $visit = (new \App\Models\Appointment)->forceFill([
                            'appointment_date' => $appointment->appointment_date,
                            'appointment_time' => $appointment->appointment_time,
                            'status' => $appointment->status,
                            'walk_in' => $appointment->walk_in,
                            'held_at' => $appointment->held_at,
                        ]);
                    @endphp
                    <tr>
                        @if($numbered ?? false)<td class="num">@if($visit->walk_in)<span class="badge badge-plain">Walk-in</span>@else{{ $appointment->queue_number ?? '—' }}@endif</td>@endif
                        <td><x-person :name="$appointment->first_name . ' ' . $appointment->last_name" :note="$note" /></td>
                        <td class="nowrap"><div><strong>{{ $appointment->appointment_time ? \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A') : '—' }}</strong><br><span class="muted">{{ \Carbon\Carbon::parse($appointment->appointment_date)->format('M d, Y') }}</span></div></td>
                        <td class="cell-text" title="{{ $appointment->reason }}">{{ Str::limit($appointment->reason ?: 'No reason provided', 80) }}</td>
                        <td><x-status :value="$visit->shownStatus()" /></td>
                        <td>
                            <div class="row">
                                @if(in_array($appointment->status, ['cancelled', 'no_show'], true))
                                    <span class="muted">No action</span>
                                @elseif($appointment->status === 'completed')
                                    <a href="{{ route('nurse.consultation', $appointment->id) }}" class="btn btn-secondary btn-sm">View</a>
                                    @if(! $appointment->position)
                                        <a href="{{ route('nurse.appointment.letter', $appointment->id) }}" class="btn btn-secondary btn-sm btn-wrap">Excuse letter</a>
                                    @endif
                                @elseif($appointment->status === 'pending')
                                    @if(! $visit->hasEnded())
                                        <form method="POST" action="{{ route('nurse.appointment.approve', $appointment->id) }}">
                                            @csrf
                                            <button type="submit" class="btn btn-primary btn-sm">Approve</button>
                                        </form>
                                    @elseif(! ($canManage ?? false))
                                        <span class="muted">Time passed</span>
                                    @endif
                                @elseif(\Carbon\Carbon::parse($appointment->appointment_date)->isAfter(today()))
                                    @unless($canManage ?? false)<span class="muted">On a later day</span>@endunless
                                @else
                                    <a href="{{ route('nurse.consultation', $appointment->id) }}" class="btn btn-primary btn-sm">{{ $appointment->status === 'in_consultation' ? 'Continue' : 'Consult' }}</a>
                                @endif

                                @if($visit->canBeNoShow())
                                    <form method="POST" action="{{ route('nurse.appointment.no-show', $appointment->id) }}" data-confirm="Mark as a no-show?" data-confirm-text="Only do this if {{ $appointment->first_name }} did not come. This cannot be undone." data-confirm-button="Mark as no-show">
                                        @csrf
                                        <button type="submit" class="btn btn-secondary btn-sm">No-show</button>
                                    </form>
                                @endif

                                @if(($canManage ?? false) && in_array($appointment->status, \App\Models\Appointment::ACTIVE, true))
                                    @if($visit->walk_in)
                                        <form method="POST" action="{{ route('nurse.appointment.cancel', $appointment->id) }}" data-confirm="Cancel this walk-in?" data-confirm-text="Only do this if it was a mistake, such as the wrong person. {{ $appointment->first_name }} is not told." data-confirm-button="Cancel walk-in">
                                            @csrf
                                            <button type="submit" class="btn btn-danger btn-sm">Cancel</button>
                                        </form>
                                    @else
                                        <a href="{{ route('nurse.appointment.reschedule', $appointment->id) }}" class="btn btn-secondary btn-sm">Reschedule</a>
                                        <form method="POST" action="{{ route('nurse.appointment.cancel', $appointment->id) }}" data-confirm="Cancel this appointment?" data-confirm-text="The student will see this on the dashboard." data-confirm-button="Cancel appointment" data-confirm-note="cancel_reason">
                                            @csrf
                                            <input type="hidden" name="cancel_reason">
                                            <button type="submit" class="btn btn-danger btn-sm">Cancel</button>
                                        </form>
                                    @endif
                                @endif
                            </div>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
@endif
