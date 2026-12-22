{{--
    Doctor Bear, the plushie of the login page. Drawn in parts so that css/mediqueue.css can move them.
    The data-mood around him (sad, cross, angry or happy) decides which face and arms show; js/login.js sets it.
--}}
<svg {{ $attributes->class('doctor-bear') }} viewBox="0 0 240 240" aria-hidden="true" focusable="false">
    <g class="bear-steam" fill="#fff" stroke="#e0726a" stroke-width="4">
        <g><path d="M34 62c-12 2-18-8-11-15-3-10 10-16 16-8 10-3 15 9 8 15 1 6-7 10-13 8z"/></g>
        <g transform="translate(240 0) scale(-1 1)"><path d="M34 62c-12 2-18-8-11-15-3-10 10-16 16-8 10-3 15 9 8 15 1 6-7 10-13 8z"/></g>
    </g>
    @foreach(['', 'translate(240 0) scale(-1 1)'] as $side)
        <g transform="{{ $side }}">
            <circle cx="66" cy="54" r="23" fill="#d9a273" stroke="#5f3b22" stroke-width="4.5"/>
            <circle cx="66" cy="55" r="12" fill="#f6dcc0"/>
            <g class="bear-leg">
                <ellipse cx="94" cy="217" rx="20" ry="14" fill="#d9a273" stroke="#5f3b22" stroke-width="4"/>
                <ellipse cx="94" cy="220" rx="9" ry="5.5" fill="#f6dcc0"/>
            </g>
        </g>
    @endforeach

    <path d="M86 146 C70 164 66 190 68 209 Q120 221 172 209 C174 190 170 164 154 146 Z" fill="#fff" stroke="#5f3b22" stroke-width="4" stroke-linejoin="round"/>
    <path d="M70 199 Q120 211 170 199 L170.5 207 Q120 219 69.5 207 Z" fill="#dfe7f5"/>
    <path d="M98 146 L120 186 L142 146 Z" fill="#7fb0ff"/>
    <path d="M98 148 L120 187 L142 148 M120 187 V213" fill="none" stroke="#5f3b22" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M92 150 C92 178 106 184 120 184 C134 184 148 178 148 150" fill="none" stroke="#14295c" stroke-width="5" stroke-linecap="round"/>
    <circle cx="120" cy="185" r="8" fill="#cbd5e6" stroke="#14295c" stroke-width="3.5"/>
    <path d="M144 188h5v5h5v5h-5v5h-5v-5h-5v-5h5z" fill="#2563eb" stroke="#2563eb" stroke-width="1.5" stroke-linejoin="round"/>

    {{-- The arm that taps the password box. It hangs straight down here; the CSS turns it at the shoulder. --}}
    <g class="bear-tap">
        <circle cx="84" cy="233" r="13" fill="#d9a273" stroke="#5f3b22" stroke-width="4"/>
        <path d="M71 162 C69 182 71 206 73 224 H95 C97 206 99 182 97 160 C92 150 76 150 71 162 Z" fill="#fff" stroke="#5f3b22" stroke-width="4" stroke-linejoin="round"/>
        <path d="M76 216 H92" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
    </g>
    <g class="bear-down" transform="translate(240 0) scale(-1 1)">
        <circle cx="61" cy="199" r="12.5" fill="#d9a273" stroke="#5f3b22" stroke-width="4"/>
        <path d="M82 154 C62 164 52 180 50 194 L71 201 C76 190 82 182 88 176 Z" fill="#fff" stroke="#5f3b22" stroke-width="4" stroke-linejoin="round"/>
        <path d="M55 189 L73 195" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
    </g>
    @foreach(['', 'translate(240 0) scale(-1 1)'] as $side)
        <g transform="{{ $side }}"><g class="bear-up">
            <circle cx="35" cy="141" r="12.5" fill="#d9a273" stroke="#5f3b22" stroke-width="4"/>
            <path d="M84 160 C70 172 48 168 38 153 L51 141 C58 149 70 149 80 148 Z" fill="#fff" stroke="#5f3b22" stroke-width="4" stroke-linejoin="round"/>
            <path d="M47 159 L57 147" stroke="#9fb0cf" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
        </g></g>
    @endforeach

    <g class="bear-head">
        <clipPath id="bear-head"><path d="M120 38 C166 38 192 66 192 100 C192 138 162 158 120 158 C78 158 48 138 48 100 C48 66 74 38 120 38 Z"/></clipPath>
        <g clip-path="url(#bear-head)">
            <path d="M40 30 H200 V170 H40 Z" fill="#d9a273"/>
            <path d="M40 112 C62 152 178 152 200 112 V170 H40 Z" fill="#cb9060"/>
            <path class="bear-flush" d="M40 30 H200 V170 H40 Z" fill="#e5392c"/>
        </g>
        <path d="M120 46 C161 46 184 71 184 100 C184 132 157 150 120 150 C83 150 56 132 56 100 C56 71 79 46 120 46 Z" fill="none" stroke="#a8703f" stroke-width="2.2" stroke-dasharray="5 5" stroke-linecap="round"/>
        <path d="M120 38 C166 38 192 66 192 100 C192 138 162 158 120 158 C78 158 48 138 48 100 C48 66 74 38 120 38 Z" fill="none" stroke="#5f3b22" stroke-width="4.5"/>
        <ellipse cx="120" cy="126" rx="29" ry="22" fill="#f6dcc0"/>
        <ellipse cx="73" cy="121" rx="11" ry="7.5" fill="#f29a86"/>
        <ellipse cx="167" cy="121" rx="11" ry="7.5" fill="#f29a86"/>

        <g class="bear-eyes">
            @foreach([88, 152] as $x)
                <circle cx="{{ $x }}" cy="103" r="9" fill="#1b2238"/>
                <circle cx="{{ $x + 3 }}" cy="100" r="3" fill="#fff"/>
            @endforeach
        </g>
        <path class="bear-eyes-happy" d="M78 105q10-13 20 0M142 105q10-13 20 0" fill="none" stroke="#1b2238" stroke-width="5" stroke-linecap="round"/>
        <g fill="none" stroke="#5f3b22" stroke-width="6" stroke-linecap="round">
            <path class="bear-brows-sad" d="M77 91 L97 84M163 91 L143 84"/>
            <path class="bear-brows-angry" d="M75 83 L100 94M165 83 L140 94"/>
        </g>

        <ellipse cx="120" cy="115" rx="9" ry="6.5" fill="#5f3b22"/>
        <path class="bear-mouth-sad" d="M110 135q10-10 20 0" fill="none" stroke="#5f3b22" stroke-width="3.6" stroke-linecap="round"/>
        <path class="bear-mouth-cross" d="M107 133q4.5-6 9 0t9 0 9 0" fill="none" stroke="#5f3b22" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        <g class="bear-mouth-angry" stroke="#5f3b22" stroke-width="3.2" stroke-linejoin="round">
            <path d="M103 141 Q104 126 120 126 Q136 126 137 141 Q120 136 103 141 Z" fill="#fff"/>
            <path d="M112 127.5V137M120 126V137M128 127.5V137" fill="none"/>
        </g>
        <path class="bear-mouth-happy" d="M107 126 H133 Q132 143 120 143 Q108 143 107 126 Z" fill="#b5313c" stroke="#5f3b22" stroke-width="3.2" stroke-linejoin="round"/>

        <path d="M53 79 C80 56 160 56 187 79" fill="none" stroke="#5f3b22" stroke-width="13"/>
        <path d="M53 79 C80 56 160 56 187 79" fill="none" stroke="#2563eb" stroke-width="7.5"/>
        <circle cx="120" cy="58" r="17" fill="#d9e2f0" stroke="#5f3b22" stroke-width="4"/>
        <circle cx="120" cy="58" r="5" fill="#14295c"/>
        <path d="M109 54a12 12 0 0 1 6-7" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
        <path class="bear-vein" d="M176 38q9 2 10-8M192 30q0 10 9 10M201 47q-10-1-10 8M185 55q0-9-9-9" fill="none" stroke="#d92d20" stroke-width="5" stroke-linecap="round"/>
    </g>

    <g class="bear-hearts" fill="#ff5a6e">
        <path d="M28 96c-14-9-14-20-6-22 4-1 6 2 6 4 0-2 3-5 7-4 7 2 7 13-7 22z"/>
        <path d="M212 84c-14-9-14-20-6-22 4-1 6 2 6 4 0-2 3-5 7-4 7 2 7 13-7 22z"/>
        <path d="M44 40c-10-7-10-15-4-16 3-1 4 1 4 3 0-2 2-4 5-3 5 1 5 9-5 16z"/>
    </g>
</svg>
