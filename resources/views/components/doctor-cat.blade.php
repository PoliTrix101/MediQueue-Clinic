{{--
    Doctor Cat, drawn in parts so that css/mediqueue.css can move them.
    js/chatbot.js adds a class such as is-waving or is-dancing to change what she does.
    Parts that are not used all the time are hidden in the CSS.
    head: show only the head, for the small round picture.
--}}
@props(['head' => false])
@php $id = $head ? 'cat-head-small' : 'cat-head'; @endphp
<svg {{ $attributes->class('doctor-cat') }} viewBox="{{ $head ? '34 14 172 172' : '0 0 240 240' }}" aria-hidden="true" focusable="false">
    <g class="cat-tail">
        <path d="M168 206 C206 212 212 186 200 172" fill="none" stroke="#38425c" stroke-width="19" stroke-linecap="round"/>
        <path d="M168 206 C206 212 212 186 200 172" fill="none" stroke="#c3cad8" stroke-width="11" stroke-linecap="round"/>
    </g>
    <g class="cat-legs">
        <ellipse cx="94" cy="217" rx="20" ry="14" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
        <ellipse cx="94" cy="220" rx="9" ry="5.5" fill="#ffc4c9"/>
        <ellipse cx="146" cy="217" rx="20" ry="14" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
        <ellipse cx="146" cy="220" rx="9" ry="5.5" fill="#ffc4c9"/>
    </g>
    <g class="cat-body">
        <path d="M86 146 C70 164 66 190 68 209 Q120 221 172 209 C174 190 170 164 154 146 Z" fill="#ffffff" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
        <path d="M70 199 Q120 211 170 199 L170.5 207 Q120 219 69.5 207 Z" fill="#dfe7f5"/>
        <path d="M98 146 L120 186 L142 146 Z" fill="#74d3bd"/>
        <path d="M98 148 L120 187 L142 148 M120 187 V213" fill="none" stroke="#38425c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M75 202 Q97 208 114 208.5 M126 208.5 Q143 208 165 202" fill="none" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
        <path d="M92 150 C92 172 104 178 120 178 C136 178 148 172 148 150" fill="none" stroke="#14295c" stroke-width="5"/>
        {{-- Seen only when she does not hold the heart. --}}
        <g class="cat-front">
            <circle cx="120" cy="180" r="7.5" fill="#cbd5e6" stroke="#14295c" stroke-width="3.5"/>
            <path d="M92.5 183h5v5h5v5h-5v5h-5v-5h-5v-5h5z" fill="#2563eb" stroke="#2563eb" stroke-width="1.5" stroke-linejoin="round"/>
        </g>
    </g>
    <g class="cat-heart">
        <path d="M120 211 C98 196 98 180 108 176 C114 174 119 178 120 182 C121 178 126 174 132 176 C142 180 142 196 120 211 Z" fill="#ff6f7d" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
        <path d="M107 186q1-4 5-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g class="cat-hold-left">
        <circle cx="98" cy="193" r="12.5" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
        <path d="M78 157 C60 170 58 192 70 201 C78 206 86 204 92 201 L88 184 C82 186 82 180 86 172 Z" fill="#ffffff" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
        </g>
    <g class="cat-hold-right" transform="translate(240 0) scale(-1 1)">
        <circle cx="98" cy="193" r="12.5" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
        <path d="M78 157 C60 170 58 192 70 201 C78 206 86 204 92 201 L88 184 C82 186 82 180 86 172 Z" fill="#ffffff" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
    </g>
    <g transform="translate(240 0) scale(-1 1)"><g class="cat-up-right">
        <circle cx="35" cy="141" r="12.5" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
        <path d="M84 160 C70 172 48 168 38 153 L51 141 C58 149 70 149 80 148 Z" fill="#ffffff" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
        <path d="M47 159 L57 147" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
    </g></g>
    <g class="cat-up-left">
        <circle cx="35" cy="141" r="12.5" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
        <path d="M84 160 C70 172 48 168 38 153 L51 141 C58 149 70 149 80 148 Z" fill="#ffffff" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
        <path d="M47 159 L57 147" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
    </g>
    @foreach(['', 'translate(240 0) scale(-1 1)'] as $side)
        <g transform="{{ $side }}"><g class="cat-down">
            <circle cx="61" cy="199" r="12.5" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
            <path d="M82 154 C62 164 52 180 50 194 L71 201 C76 190 82 182 88 176 Z" fill="#ffffff" stroke="#38425c" stroke-width="4" stroke-linejoin="round"/>
            <path d="M55 189 L73 195" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
        </g></g>
    @endforeach
    <g class="cat-head">
        <g class="cat-ear">
        <path d="M56 88 C46 60 47 38 54 30 C66 30 88 42 100 54 Z" fill="#c3cad8" stroke="#38425c" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M62 66 C58 54 58 46 60 42 C67 44 76 49 83 55 Z" fill="#ffc4c9"/>
        </g>
        <g transform="translate(240 0) scale(-1 1)">
        <path d="M56 88 C46 60 47 38 54 30 C66 30 88 42 100 54 Z" fill="#c3cad8" stroke="#38425c" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M62 66 C58 54 58 46 60 42 C67 44 76 49 83 55 Z" fill="#ffc4c9"/>
        </g>
        <clipPath id="{{ $id }}">
        <path d="M120 38 C166 38 192 66 192 100 C192 138 162 158 120 158 C78 158 48 138 48 100 C48 66 74 38 120 38 Z"/>
        </clipPath>
        <path d="M120 38 C166 38 192 66 192 100 C192 138 162 158 120 158 C78 158 48 138 48 100 C48 66 74 38 120 38 Z" fill="#c3cad8"/>
        <g clip-path="url(#{{ $id }})">
        <path d="M40 112 C62 152 178 152 200 112 V170 H40 Z" fill="#b0b9ca"/>
        </g>
        <path d="M120 46 C161 46 184 71 184 100 C184 132 157 150 120 150 C83 150 56 132 56 100 C56 71 79 46 120 46 Z" fill="none" stroke="#8e99b0" stroke-width="2.2" stroke-dasharray="5 5" stroke-linecap="round"/>
        <path d="M120 38 C166 38 192 66 192 100 C192 138 162 158 120 158 C78 158 48 138 48 100 C48 66 74 38 120 38 Z" fill="none" stroke="#38425c" stroke-width="4.5"/>
        <ellipse cx="120" cy="125" rx="24" ry="17" fill="#eef1f7"/>
        <ellipse cx="76" cy="124" rx="11" ry="7.5" fill="#ffb3b6"/>
        <ellipse cx="164" cy="124" rx="11" ry="7.5" fill="#ffb3b6"/>
        <g class="cat-look"><g class="cat-eyes">
        <circle cx="88" cy="104" r="9.5" fill="#1b2238"/>
        <circle cx="91.04" cy="100.58" r="3.2" fill="#fff"/>
        <circle cx="84.58" cy="107.42" r="1.6" fill="#fff" opacity=".8"/>
        <circle cx="152" cy="104" r="9.5" fill="#1b2238"/>
        <circle cx="155.04" cy="100.58" r="3.2" fill="#fff"/>
        <circle cx="148.58" cy="107.42" r="1.6" fill="#fff" opacity=".8"/>
        </g></g>
        <path class="cat-eyes-happy" d="M78 107q10 -13 20 0M142 107q10 -13 20 0" fill="none" stroke="#1b2238" stroke-width="5" stroke-linecap="round"/>
        <path class="cat-eyes-closed" d="M78 104q10 9 20 0M142 104q10 9 20 0" fill="none" stroke="#1b2238" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M113 114h14l-7 8z" fill="#ff8f9a" stroke="#38425c" stroke-width="2.5" stroke-linejoin="round"/>
        <path class="cat-mouth" d="M120 122v5M110 127q5 7 10 0q5 7 10 0" fill="none" stroke="#38425c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <g class="cat-yawn">
            <ellipse cx="120" cy="135" rx="12" ry="13" fill="#7d2e41" stroke="#38425c" stroke-width="3.2"/>
            <ellipse cx="120" cy="142" rx="7" ry="4.5" fill="#ff8f9a"/>
        </g>
        <path d="M44 108l18 3M43 122l19-1M196 108l-18 3M197 122l-19-1" stroke="#38425c" stroke-width="3" stroke-linecap="round"/>
        <path d="M54 82 C58 50 86 33 120 33 C154 33 182 50 186 82 C160 68 80 68 54 82 Z" fill="#3fb89c" stroke="#38425c" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M63 71 C86 60 154 60 177 71" fill="none" stroke="#d3f5ec" stroke-width="2.2" stroke-dasharray="5 5" stroke-linecap="round"/>
        <path d="M117.2 41.5h5.7v5.7h5.7v5.7h-5.7v5.7h-5.7v-5.7h-5.7v-5.7h5.7z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
    </g>
    {{-- In front of the head, with the paw that holds it. --}}
    <g class="cat-clipboard">
        <g transform="rotate(8 205 122)">
            <rect x="181" y="92" width="50" height="60" rx="6" fill="#c98f5c" stroke="#38425c" stroke-width="4"/>
            <rect x="188" y="102" width="36" height="43" rx="3" fill="#fff"/>
            <rect x="196" y="86" width="20" height="11" rx="4" fill="#cbd5e6" stroke="#38425c" stroke-width="3"/>
            <path d="M194 112h24M194 121h24M194 130h15" stroke="#7fa3ea" stroke-width="3.5" stroke-linecap="round"/>
        </g>
        <circle cx="204" cy="152" r="12.5" fill="#c3cad8" stroke="#38425c" stroke-width="4"/>
    </g>
    <g class="cat-notes" fill="none" stroke="#2563eb" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
        <g><path d="M22 62V36l16-5v26"/><ellipse cx="17" cy="62" rx="5" ry="4" fill="#2563eb"/><ellipse cx="33" cy="57" rx="5" ry="4" fill="#2563eb"/></g>
        <g><path d="M212 54V26q3 9 12 11"/><ellipse cx="207" cy="54" rx="5" ry="4" fill="#2563eb"/></g>
    </g>
    <g class="cat-sparkles" fill="#f5b301">
        <path d="M36 150q2 10 12 12q-10 2-12 12q-2-10-12-12q10-2 12-12z"/>
        <path d="M206 134q2 9 11 11q-9 2-11 11q-2-9-11-11q9-2 11-11z"/>
        <path d="M212 178q1.5 6 8 7.5q-6.5 1.5-8 7.5q-1.5-6-8-7.5q6.5-1.5 8-7.5z"/>
    </g>
    <g class="cat-zzz" fill="none" stroke="#2563eb" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M184 46h9l-9 11h9"/>
        <path d="M200 26h12l-12 14h12"/>
        <path d="M218 2h15l-15 17h15"/>
    </g>
</svg>
