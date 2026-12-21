{{-- Filters the rows of the table on this page as you type. --}}
@props(['table', 'label'])
<div class="search">
    <x-icon name="search" />
    <input type="search" class="input" data-filter="{{ $table }}" aria-label="{{ $label }}" placeholder="{{ $label }}" autocomplete="off">
</div>
