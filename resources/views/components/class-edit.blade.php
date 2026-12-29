{{-- A button with which the nurse adds or corrects the course, year level and section of a student. Once per page. --}}
@props(['student'])
<button type="button" class="btn btn-secondary btn-sm" data-open="classDialog"><x-icon name="pen" /> Edit class</button>
<dialog class="dialog" id="classDialog" aria-labelledby="classTitle">
    <h2 id="classTitle">Class of {{ $student->name }}</h2>
    <form method="POST" action="{{ route('nurse.students.class', $student) }}" class="stack">
        @csrf
        @method('PUT')
        <x-class-inputs :person="$student->toArray()" />
        <div class="form-actions">
            <button type="button" class="btn btn-secondary" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Save class</button>
        </div>
    </form>
</dialog>
