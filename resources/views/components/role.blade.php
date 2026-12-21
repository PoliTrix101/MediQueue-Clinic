@props(['value'])
@php([$label, $tone] = ['admin' => ['Admin', 'badge-info'], 'nurse' => ['Nurse', 'badge-ok'], 'staff' => ['Staff', 'badge-warn']][$value] ?? ['Student', ''])
<span class="badge badge-plain {{ $tone }}">{{ $label }}</span>
