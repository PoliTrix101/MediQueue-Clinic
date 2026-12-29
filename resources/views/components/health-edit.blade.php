{{-- A button with which the nurse adds or corrects the allergies and health conditions of somebody. Once per page. --}}
@props(['student'])
<button type="button" class="btn btn-secondary btn-sm" data-open="healthDialog"><x-icon name="pen" /> Edit health</button>
<dialog class="dialog" id="healthDialog" aria-labelledby="healthTitle">
    <h2 id="healthTitle">Health information of {{ $student->name }}</h2>
    <p>Write “None” if they have none. An empty box means that nobody has asked yet.</p>
    <form method="POST" action="{{ route('nurse.students.health', $student) }}" class="stack">
        @csrf
        @method('PUT')
        <x-health-inputs :person="$student" />
        <div class="form-actions">
            <button type="button" class="btn btn-secondary" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Save health</button>
        </div>
    </form>
</dialog>
