{{-- For somebody who left LLCC. Asks for the reason first. Admins cannot be archived. Once per page. --}}
@props(['user'])
@if($user && $user->role !== 'admin' && ! $user->isArchived())
    <section class="card">
        <div class="card-head"><h2>Left LLCC?</h2></div>
        <div class="card-body">
            <p class="muted">Archive this account. Nothing is deleted, and you can restore it at any time.</p>
            <div class="form-actions"><button type="button" class="btn btn-secondary" data-open="archiveDialog"><x-icon name="archive" /> Archive account</button></div>
        </div>
    </section>

    <dialog class="dialog" id="archiveDialog" aria-labelledby="archiveTitle">
        <h2 id="archiveTitle">Archive the account of {{ $user->name }}?</h2>
        <ul class="ticks">
            <li><x-icon name="lock" /> They are logged out and cannot log in any more.</li>
            <li><x-icon name="users" /> They leave every list.{{ $user->role === 'nurse' ? ' Students cannot book on days when no other nurse is in.' : ' Visits they booked are cancelled.' }}</li>
            <li><x-icon name="record" /> The clinic records {{ $user->role === 'nurse' ? 'they wrote' : 'about them' }} are kept.</li>
        </ul>
        <form method="POST" action="{{ route('admin.archive.store', $user) }}" class="stack" data-once>
            @csrf
            <div class="field">
                <label for="archiveReason">Why? <span class="required" aria-hidden="true">*</span></label>
                <select id="archiveReason" name="reason" class="input" required>
                    <option value="">Choose a reason</option>
                    @foreach(\App\Models\AccountArchive::reasonsFor($user) as $reason)
                        <option @selected(old('reason') === $reason)>{{ $reason }}</option>
                    @endforeach
                </select>
            </div>
            <div class="field">
                <label for="archiveNote">Note</label>
                <input type="text" id="archiveNote" name="note" class="input" value="{{ old('note') }}" maxlength="255" autocomplete="off" aria-describedby="archiveNoteHint">
                <p class="hint" id="archiveNoteHint">Only needed for “{{ \App\Models\AccountArchive::OTHER }}”. Other admins can read it, so leave out medical details.</p>
            </div>
            <div class="form-actions">
                <button type="button" class="btn btn-secondary" data-close>Cancel</button>
                <button type="submit" class="btn btn-danger-solid">Archive account</button>
            </div>
        </form>
    </dialog>
@endif
