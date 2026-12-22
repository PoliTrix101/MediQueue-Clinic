{{-- Animated clinic behind the login text. Decoration only: motion is in mediqueue.css, eyes and clock in login.js. --}}
<svg class="scene" viewBox="0 0 640 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb6ff" /><stop offset="1" stop-color="#ffe3b8" /></linearGradient>
        <clipPath id="pane"><rect x="46" y="66" width="148" height="138" rx="4" /></clipPath>
    </defs>

    {{-- Room --}}
    <rect x="-3000" y="430" width="7000" height="600" fill="#1d3a80" />
    <rect x="-3000" y="422" width="7000" height="9" fill="#6d8fdc" />
    <path d="M60 500 98 431H250L300 500z" fill="#ffe9bf" opacity=".12" />

    {{-- On the wall. Hidden on phones, where the scene is a low banner. --}}
    <g class="on-wall">
        {{-- Window --}}
        <rect x="38" y="58" width="164" height="154" rx="9" fill="#e9f0ff" />
        <g clip-path="url(#pane)">
            <rect x="46" y="66" width="148" height="138" fill="url(#sky)" />
            <circle cx="160" cy="112" r="17" fill="#fff3cf" />
            <g class="cloud" fill="#fff"><circle cx="70" cy="104" r="11" /><circle cx="85" cy="98" r="15" /><circle cx="101" cy="105" r="10" /><rect x="60" y="103" width="50" height="12" rx="6" /></g>
            <path d="M40 186q36-34 74-10t90-14v60H40z" fill="#3f9a6b" />
            <path d="M40 200q50-22 160-4v20H40z" fill="#2f7f58" />
        </g>
        <path d="M120 66v138M46 134h148" stroke="#e9f0ff" stroke-width="6" />
        <rect x="30" y="208" width="180" height="10" rx="4" fill="#c9d8fb" />

        {{-- Heart poster --}}
        <rect x="240" y="84" width="72" height="92" rx="5" fill="#f4f7ff" />
        <path class="heart" d="M276 146c-34-20-24-42-10-41 6 0 9 5 10 8 1-3 4-8 10-8 14-1 24 21-10 41z" fill="#e5484d" />
        <path d="M252 162h48" stroke="#b9c9ee" stroke-width="4" stroke-linecap="round" />

        {{-- Clock, shows the real time --}}
        <circle cx="366" cy="114" r="29" fill="#c9d8fb" /><circle cx="366" cy="114" r="24" fill="#fff" />
        <g stroke="#14295c" stroke-linecap="round">
            <path class="hand-hour" d="M366 114v-12" stroke-width="4" />
            <path class="hand-minute" d="M366 114v-18" stroke-width="2.5" />
        </g>
        <circle cx="366" cy="114" r="2.8" fill="#e5484d" />

        {{-- Sign --}}
        <rect x="424" y="66" width="196" height="54" rx="9" fill="#f4f7ff" />
        <rect x="434" y="76" width="34" height="34" rx="8" fill="#2563eb" />
        <path d="M451 84v18M442 93h18" stroke="#fff" stroke-width="6" stroke-linecap="round" />
        <text x="478" y="90" fill="#14295c" font-size="13" font-weight="600">Lapu-Lapu City</text>
        <text x="478" y="107" fill="#14295c" font-size="13" font-weight="600">College Clinic</text>
    </g>

    {{-- Waiting chairs and a student looking at a phone --}}
    <g class="waiting">
        <g fill="#5d84dc">
            <rect x="52" y="292" width="60" height="50" rx="9" /><rect x="118" y="292" width="60" height="50" rx="9" />
            <rect x="46" y="350" width="140" height="13" rx="6" />
            <path d="M60 362h8v68h-8zM164 362h8v68h-8z" />
        </g>
        <g>
            <g class="leg-swing">
                <path d="M150 350v58" stroke="#22315f" stroke-width="17" stroke-linecap="round" />
                <path d="M144 420q0-10 10-10h8q12 2 14 12h-32z" fill="#f4f7ff" />
            </g>
            <path d="M100 346h54" stroke="#2c3d74" stroke-width="20" stroke-linecap="round" />
            <path d="M157 348v62" stroke="#2c3d74" stroke-width="17" stroke-linecap="round" />
            <path d="M149 430q0-12 10-12h9q14 2 16 12z" fill="#fff" />
            <g class="breathe">
                <path d="M78 350v-42q0-24 24-24t24 24v42z" fill="#fff" />
                <path d="M78 334h48v16H78z" fill="#e3eafc" />
                <path d="M94 270h16v18q-8 8-16 0z" fill="#c98d63" />
                <g class="nod">
                    <circle cx="104" cy="254" r="22" fill="#dda276" />
                    <path d="M80 262q-7-34 24-35 22 0 23 19-14 2-22-4-3 10-11 11l-4 12q-4 6-10-3z" fill="#2a1c1a" />
                    <g class="blink" fill="#1c1a24"><circle cx="112" cy="256" r="2.4" /><circle cx="122" cy="256" r="2.2" /></g>
                    <path d="M112 266q5 3 9 0" stroke="#96573a" stroke-width="2" fill="none" stroke-linecap="round" />
                </g>
                <path d="M100 300q4 24 14 26l24-4" stroke="#dda276" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M94 302q2-8 10-6l6 18-14 5z" fill="#e3eafc" />
                <rect x="135" y="303" width="13" height="23" rx="3" fill="#101a38" transform="rotate(14 141 314)" />
                <circle class="phone-glow" cx="134" cy="308" r="15" fill="#9dd3ff" />
            </g>
        </g>
    </g>

    {{-- Plant --}}
    <g fill="#3fa873">
        <path class="leaf" d="M236 396q-32-24-24-62 26 20 24 62z" />
        <path class="leaf leaf-b" d="M236 396q30-22 28-56-28 14-28 56z" fill="#2f8a5c" />
        <path class="leaf leaf-c" d="M236 398q-12-40 2-78 14 40-2 78z" />
    </g>
    <path d="M216 392h40l-6 38h-28z" fill="#f0a35e" /><rect x="212" y="388" width="48" height="9" rx="3" fill="#ffbd7d" />

    {{-- Nurse behind the desk; the eyes follow the cursor --}}
    <g class="nurse">
        <g class="breathe slow">
            <g class="wave">
                <path d="M505 268l28 20 12-38" stroke="#1ea6a0" stroke-width="17" fill="none" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M543 256l4-16" stroke="#e8b088" stroke-width="12" stroke-linecap="round" />
                <circle cx="549" cy="232" r="9" fill="#e8b088" /><path d="M543 226l-3-9M549 224v-11M555 226l4-9" stroke="#e8b088" stroke-width="4.5" stroke-linecap="round" />
            </g>
            <circle cx="492" cy="180" r="12" fill="#38231d" />
            <path d="M430 322v-38q2-28 32-30h26q30 2 32 30v38z" fill="#27bdb5" />
            <path d="M463 254l12 18 12-18z" fill="#e8b088" />
            <path d="M462 254l13 20 13-20" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round" />
            <path d="M459 256q-6 34 10 36t13-18" stroke="#33437a" stroke-width="3.5" fill="none" /><circle cx="482" cy="271" r="5" fill="#cfdcf8" />
            <rect x="493" y="284" width="17" height="21" rx="3" fill="#fff" /><path d="M501.5 288v9M497 292.5h9" stroke="#e5484d" stroke-width="3" />
            <path d="M440 272q-14 24-6 38h30" stroke="#1ea6a0" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round" /><circle cx="470" cy="309" r="8" fill="#e8b088" />
            <path d="M467 236h16v20q-8 8-16 0z" fill="#d1966e" />
            <circle cx="475" cy="215" r="27" fill="#efbb93" />
            <path d="M446 220q-6-38 29-39 35 1 29 39-6-4-7-14-22 0-32-12-5 16-14 16-1 7-5 10z" fill="#38231d" />
            <g class="blink"><ellipse cx="465" cy="218" rx="5.5" ry="6" fill="#fff" /><ellipse cx="486" cy="218" rx="5.5" ry="6" fill="#fff" />
                <g class="pupils" fill="#1c1a24"><circle cx="465" cy="218" r="3" /><circle cx="486" cy="218" r="3" /></g></g>
            <path class="eyes-shut" d="M459 218q6 5 12 0M480 218q6 5 12 0" stroke="#38231d" stroke-width="2.6" fill="none" stroke-linecap="round" />
            <path d="M467 229q8 8 17 0" stroke="#a24d3b" stroke-width="2.8" fill="none" stroke-linecap="round" />
            <circle cx="457" cy="227" r="4" fill="#ee8f7a" opacity=".5" /><circle cx="495" cy="227" r="4" fill="#ee8f7a" opacity=".5" />
        </g>
    </g>

    {{-- Desk and monitor --}}
    <rect x="396" y="320" width="3000" height="111" fill="#dfe8fd" />
    <rect x="396" y="346" width="3000" height="8" fill="#2563eb" />
    <rect x="384" y="310" width="3000" height="14" rx="5" fill="#fff" />
    <path d="M588 292h12v18h-12z" fill="#9fb3e2" /><rect x="556" y="246" width="78" height="50" rx="6" fill="#101a38" />
    <path class="pulse" d="M563 272h16l5-12 8 25 7-19 4 6h24" stroke="#4ce0b3" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />

    {{-- Student at the desk --}}
    <g>
        <path d="M322 346v66M343 346v66" stroke="#2c3d74" stroke-width="18" stroke-linecap="round" />
        <path d="M310 432q0-13 11-13h9q9 2 10 13zM334 432q0-13 11-13h9q12 2 14 13z" fill="#fff" />
        <g class="breathe">
            <rect x="286" y="274" width="34" height="62" rx="13" fill="#ef7f4d" /><rect x="282" y="302" width="17" height="28" rx="6" fill="#d9652f" />
            <path d="M306 352v-52q0-26 26-26t26 26v52z" fill="#fff" /><path d="M306 340h52v12h-52z" fill="#e3eafc" />
            <path d="M318 276q-8 24-2 48" stroke="#d9652f" stroke-width="6" fill="none" />
            <path d="M325 260h16v18q-8 8-16 0z" fill="#b87b52" />
            <g class="nod late">
                <path d="M311 246q-14 30-2 50 14-6 12-40z" fill="#1d1518" />
                <circle cx="334" cy="243" r="23" fill="#cd9063" />
                <path d="M309 252q-6-36 25-37 21 0 24 20-18 3-28-5-4 14-12 15z" fill="#1d1518" />
                <g class="blink" fill="#1c1a24"><circle cx="343" cy="244" r="2.5" /><circle cx="353" cy="244" r="2.3" /></g>
                <path d="M342 254q6 4 10-1" stroke="#8a4a30" stroke-width="2.2" fill="none" stroke-linecap="round" />
            </g>
            <path d="M340 298q4 20 20 18l26-10" stroke="#cd9063" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M334 300q2-10 12-7l6 17-15 6z" fill="#e3eafc" />
        </g>
    </g>

    {{-- Doctor walking past --}}
    <g class="walker"><g class="walk-bob">
        <g class="stride stride-b"><path d="M0 386v66" stroke="#26356a" stroke-width="18" stroke-linecap="round" /><path d="M-9 470q0-13 10-13h8q13 2 15 13z" fill="#0e1735" /></g>
        <g class="stride"><path d="M0 386v66" stroke="#33457f" stroke-width="18" stroke-linecap="round" /><path d="M-9 470q0-13 10-13h8q13 2 15 13z" fill="#16224a" /></g>
        <path d="M-28 408v-88q0-28 28-28t27 28v88z" fill="#fff" /><path d="M8 294q12 50 4 114h15v-88q0-22-19-26z" fill="#dbe5fb" />
        <path d="M-3 296l12 22 6-20z" fill="#5d84dc" />
        <path d="M-7 276H9v20q-8 7-16 0z" fill="#c98d63" /><circle cx="2" cy="258" r="25" fill="#e0a77c" />
        <path d="M-24 262q-4-34 24-36 26 0 28 20-16 3-26-4-6 6-12 6l-4 18q-6 5-10-4z" fill="#6b6f80" />
        <g class="blink" fill="#1c1a24"><circle cx="12" cy="258" r="2.6" /><circle cx="22" cy="258" r="2.3" /></g>
        <path d="M11 269q6 4 11 0" stroke="#96573a" stroke-width="2.2" fill="none" stroke-linecap="round" />
        <path d="M0 316q-8 32 6 40l24-4" stroke="#eef3ff" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="22" y="322" width="28" height="38" rx="3" fill="#f0a35e" transform="rotate(10 36 341)" /><circle cx="32" cy="352" r="7" fill="#e0a77c" />
    </g></g>
</svg>
