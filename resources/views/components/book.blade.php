{{-- A medicine as a book of the game. With "preview" it shows what is typed in the form around it. --}}
@props(['medicine', 'preview' => false])
<article {{ $attributes->class('book') }}>
    @if($preview)
        <div>
            <h3 data-preview="name" data-empty="Medicine name">{{ $medicine->name }}</h3>
            <p class="book-class" data-preview="drug_class" data-empty="Drug class">{{ $medicine->drug_class }}</p>
        </div>
        <dl>
            <div><dt>Answer in the game</dt><dd class="is-answer" data-preview="definition" data-empty="What the medicine does">{{ $medicine->definition }}</dd></div>
            <div><dt>Common use</dt><dd data-preview="common_use" data-empty="What it is taken for">{{ $medicine->common_use }}</dd></div>
        </dl>
    @else
        <div>
            <h3>{{ $medicine->name }}</h3>
            <p class="book-class">{{ $medicine->drug_class }}</p>
        </div>
        <dl>
            <div><dt>Answer in the game</dt><dd class="is-answer">{{ $medicine->definition }}</dd></div>
            <div><dt>Common use</dt><dd>{{ $medicine->common_use }}</dd></div>
        </dl>
    @endif
    {{ $slot }}
</article>
