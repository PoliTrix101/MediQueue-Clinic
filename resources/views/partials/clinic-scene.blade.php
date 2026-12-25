{{-- Animated clinic behind the login text: a glass clinic by the sea, with the Mactan bridge outside. Decoration only.
     Its colours by day, at sunset and at night, and all motion, are in mediqueue.css. Eyes, clock and depth are in login.js. --}}
<span class="orb" aria-hidden="true">
    <svg viewBox="-50 -50 100 100" focusable="false">
        <g class="after-dark" fill="#fff"><path class="star" d="M-26-175q2 13 15 15-13 2-15 15-2-13-15-15 13-2 15-15z" /><path class="star" d="M-150-113q2 13 15 15-13 2-15 15-2-13-15-15 13-2 15-15z" /><path class="star" d="M126-81q2 13 15 15-13 2-15 15-2-13-15-15 13-2 15-15z" /></g>
        <use href="#cloud" fill="url(#puff)" transform="translate(-108 26) scale(2)" />
    </svg>
</span>
<svg class="scene" viewBox="0 0 640 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    <defs>
        <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--haze-2)" stop-opacity="0" /><stop offset=".6" stop-color="var(--haze-2)" stop-opacity=".85" /><stop offset="1" stop-color="var(--haze)" /></linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sea)" /><stop offset="1" stop-color="var(--sea-2)" /></linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wall)" /><stop offset="1" stop-color="var(--wall-2)" /></linearGradient>
        <linearGradient id="puff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--cloud)" /><stop offset="1" stop-color="var(--cloud-2)" /></linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".24" /><stop offset="1" stop-color="#ffe2a0" stop-opacity="0" /></linearGradient>
        <radialGradient id="spill"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".6" /><stop offset="1" stop-color="#ffe2a0" stop-opacity="0" /></radialGradient>
        <radialGradient id="glow"><stop offset="0" stop-color="#ffb552" /><stop offset=".35" stop-color="#ffa35c" stop-opacity=".7" /><stop offset="1" stop-color="#ff8a5c" stop-opacity="0" /></radialGradient>
        <pattern id="slats" width="15" height="10" patternUnits="userSpaceOnUse"><path d="M1 0v10" stroke="#fff" stroke-width="2" opacity=".1" /></pattern>

        <path id="cloud" d="M14 48a16 16 0 0 1 2-32 27 27 0 0 1 49-8 22 22 0 0 1 36 10 15.5 15.5 0 0 1 3 30z" />
        <g id="clouds"><use href="#cloud" x="-196" y="92" /><use href="#cloud" transform="translate(-20 146) scale(.6)" /><use href="#cloud" x="86" y="120" /><use href="#cloud" transform="translate(300 138) scale(.7)" /></g>
        <g id="tower">
            <path d="M-7 30-4-92M7 30 4-92M-6-48H6M-7 3H7" stroke-width="4" />
            <path d="M0-89-160 0M0-85-140 0M0-81-120 0M0-77-100 0M0-72-80 0M0-67-60 0M0-61-40 0M0-53-20 0M0-89 160 0M0-85 140 0M0-81 120 0M0-77 100 0M0-72 80 0M0-67 60 0M0-61 40 0M0-53 20 0" />
        </g>
        <path id="frond" d="M0 0C18-26 58-34 88 20 82 11 77 8 72 8L70 19C65 4 60 2 56 1L52 13C47-3 42-5 38-5L33 6C28-7 22-7 18-5L12 3C8-3 4-2 0 0z" />
        <g id="lamp" fill="url(#beam)"><path d="M-18 0H18L80 302H-80z" /><path d="M-14 0H14L54 302H-54z" /><path d="M-10 0H10L30 302H-30z" /></g>
        <g id="medicine">
            <path d="M4-24h12v24H4zM6-30h8v6H6z" fill="#fff" /><path d="M4-17h12v9H4z" fill="#ff8b7e" />
            <path d="M20-19h12v19H20zM22-24h8v5h-8z" fill="#f0a35e" /><path d="M20-13h12v7H20z" fill="#fff" />
            <path d="M38-27h15v27H38z" fill="#8ff0d5" /><path d="M38-20h15v5H38z" fill="#fff" />
            <path d="M57-16h22v16H57z" fill="#fff" /><path d="M68-12v8M64-8h8" stroke="#e5484d" stroke-width="3" />
            <path d="M84-25h9v25h-9z" fill="#ffd36e" /><path d="M94-21h9v21h-9z" fill="#c4d6ff" />
        </g>
    </defs>

    {{-- Far away: moves a little against the clinic when the cursor moves --}}
    <g class="far">
        <rect class="haze" x="-3000" y="50" width="7000" height="198" fill="url(#haze)" />
        <g class="low-sun"><circle cx="247" cy="204" r="160" fill="url(#glow)" /><g fill="#fff3c9"><circle cx="247" cy="188" r="66" opacity=".2" /><circle cx="247" cy="188" r="47" opacity=".28" /><circle cx="247" cy="188" r="30" /></g></g>
        <g class="clouds" fill="url(#puff)"><use href="#clouds" /><use href="#clouds" x="-700" /></g>
        <path d="M-700 248V222Q-600 184-480 224-400 180-290 220-200 176-90 218 0 188 90 220 190 172 300 218 380 194 470 222V248z" fill="var(--hill)" />
        <path d="M-700 248V238Q-560 206-430 238-330 212-220 240-120 216-20 240 80 208 190 240 300 216 410 242V248z" fill="var(--hill-2)" />
        <path d="M-60 248v-16h8v16h3v-24h9v24h3v-12h11v12h4v-20h7v20h14v-14h9v14h3v-29h8v29h3v-18h10v18h120v-15h9v15h3v-25h8v25h3v-11h12v11h40v-19h8v19h4v-13h10v13z" fill="var(--city)" />
        <path class="after-dark" d="M-57 235v9M-46 227v16M-41 231v9M-31 238v6M-18 231v13M-13 236v5M3 237v7M19 222v20M23 228v8M33 233v9M157 236v6M174 226v17M187 239v4M247 232v11M260 237v5" stroke="#ffdf94" stroke-width="1.8" stroke-dasharray="1.8 2.6" />
        <rect x="-3000" y="246" width="7000" height="190" fill="url(#sea)" />
        <path class="low-sun" d="M222 252h50M229 260h38M220 268h42M234 276h26M226 284h38M236 292h20" stroke="#fff0c4" stroke-width="3.4" stroke-linecap="round" />
        <path class="shimmer" d="M-280 262h22M-214 276h30M-150 258h16M-96 288h26M-60 268h14M70 270h20M112 286h26M186 262h16M294 280h30M286 262h14M330 288h24M368 266h16" stroke="#fff" stroke-width="2" stroke-linecap="round" />

        {{-- The Mactan bridge and its traffic --}}
        <g stroke="var(--bridge)" fill="none">
            <path d="M-900 226H900M-560 226v24M-490 226v24M-420 226v24M-350 226v24M-280 226v24M284 226v24M354 226v24M424 226v24" stroke-width="5" />
            <use href="#tower" x="-118" y="226" /><use href="#tower" x="214" y="226" />
        </g>
        <path class="cars" d="M-900 221H900" stroke="#fff3bf" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 37" />

        <g class="boat"><path d="M14 268V240l22 28z" fill="#ff8a5c" /><path d="M11 268v-24L-4 268z" fill="#fff" /><path d="M-8 271h50l-7 9H0z" fill="#fff" /><path d="M-8 271h50l-2 3H-6z" fill="#e5484d" /></g>
        <g class="plane"><path d="M2-1-7-13h6L9-3h25q9 1 11 5-3 3-12 3H8Q3 5 2-1z" fill="#fff" /><path d="M16 1h12L15 11h-5z" fill="#c3d5fb" /><path d="M-7-13h6L9-3H3z" fill="#e5484d" /></g>
    </g>
    <g class="high-clouds" fill="url(#puff)"><use href="#cloud" transform="translate(584 -118) scale(.95)" /><use href="#cloud" transform="translate(792 -172) scale(1.3)" /></g>

    {{-- Beach, palm tree and flowers --}}
    <g class="on-wall beach">
        <path d="M-3000 330Q-300 312-20 334V460H-3000z" fill="var(--sand)" stroke="#fff" stroke-width="4" stroke-opacity=".55" />
        <path d="M-3000 358Q-280 338-20 364V460H-3000z" fill="var(--leaf)" />
        <path d="M-3000 394Q-240 376-20 398V460H-3000z" fill="var(--leaf-2)" />
        <path d="M-196 448q-16-130 6-242" stroke="var(--trunk)" stroke-width="12" stroke-linecap="round" fill="none" />
        <g class="palm" fill="var(--leaf-2)"><use href="#frond" transform="translate(-190 206) rotate(-58)" /><use href="#frond" transform="translate(-190 206) scale(-1 1) rotate(-52)" /><g fill="var(--leaf)"><use href="#frond" transform="translate(-190 206) rotate(-20)" /><use href="#frond" transform="translate(-190 206) scale(-1 1) rotate(-14)" /><use href="#frond" transform="translate(-190 206) rotate(18)" /><use href="#frond" transform="translate(-190 206) scale(-1 1) rotate(24)" /></g><path d="M-196 212h.01M-186 213h.01" stroke="#8a5636" stroke-width="11" stroke-linecap="round" /></g>
        <path d="M-132 442q-8-26 16-30 4-20 24-14 18-8 26 12 22 2 18 32z" fill="var(--leaf)" />
        <path d="M-112 420h.01M-94 410h.01M-78 424h.01M-100 432h.01M-62 432h.01" stroke="#ff9db4" stroke-width="7" stroke-linecap="round" />
    </g>

    {{-- Glass side of the clinic --}}
    <g class="on-wall">
        <path d="M46 300-34 316V440L46 396z" fill="var(--low-2)" />
        <path d="M46 300H410V396H46z" fill="var(--low)" />
        <path d="M66 300 136 115h30L96 300zM106 300 176 115h9L115 300zM300 300 370 115h26L326 300z" fill="#fff" opacity=".13" />
        <path d="M46 118H410M46 115V300M165 115V300M288 115V300M6 95V308" stroke="var(--frame)" stroke-width="6" />
        <path d="M-36 312 46 296H414v8H46L-36 321z" fill="var(--frame)" />
    </g>

    {{-- Floor, and the wall behind the nurse --}}
    <path d="M410 70H3400V396H410z" fill="url(#wall)" /><path d="M410 70H3400V396H410z" fill="url(#slats)" />
    <path d="M410 70V396" stroke="var(--frame)" stroke-width="7" />
    <path d="M46 396H3400V440H-34z" fill="var(--floor)" />
    <path d="M118 396 59 440M190 396 152 440M262 396 245 440M334 396 338 440M406 396 431 440M23 409H3400" stroke="#fff" stroke-width="1.5" opacity=".3" />

    {{-- On the wall. Hidden on phones, where the scene is a low banner. --}}
    <g class="on-wall">
        <path d="M600 134H942V292H600z" fill="#14295c" opacity=".28" />
        <use href="#medicine" x="604" y="180" /><use href="#medicine" x="714" y="180" /><use href="#medicine" x="826" y="180" />
        <use href="#medicine" transform="translate(708 232) scale(-1 1)" /><use href="#medicine" transform="translate(822 232) scale(-1 1)" /><use href="#medicine" transform="translate(936 232) scale(-1 1)" />
        <use href="#medicine" x="640" y="284" /><use href="#medicine" x="752" y="284" />
        <path d="M600 134H942V288H600zM600 182H942M600 234H942M712 134V288M824 134V288" stroke="var(--frame)" stroke-width="5" fill="none" />

        {{-- Heart poster --}}
        <g transform="translate(330 60) scale(.8)">
            <rect x="240" y="84" width="72" height="92" rx="5" fill="#f4f7ff" />
            <path class="heart" d="M276 146c-34-20-24-42-10-41 6 0 9 5 10 8 1-3 4-8 10-8 14-1 24 21-10 41z" fill="#e5484d" />
            <path d="M252 162h48" stroke="#b9c9ee" stroke-width="4" stroke-linecap="round" />
        </g>

        {{-- Clock, shows the real time --}}
        <g transform="translate(177 70) scale(.72)">
            <circle cx="366" cy="114" r="29" fill="#c9d8fb" /><circle cx="366" cy="114" r="24" fill="#fff" />
            <g stroke="#14295c" stroke-linecap="round">
                <path class="hand-hour" d="M366 114v-12" stroke-width="4" />
                <path class="hand-minute" d="M366 114v-18" stroke-width="2.5" />
            </g>
            <circle cx="366" cy="114" r="2.8" fill="#e5484d" />
        </g>

        {{-- Ceiling and its lights --}}
        <path d="M-34 76 46 115H3400V76z" fill="var(--ceiling)" />
        <g class="lights"><use href="#lamp" x="120" y="94" /><use href="#lamp" x="270" y="94" /><use href="#lamp" x="420" y="94" /><use href="#lamp" x="570" y="94" /><use href="#lamp" x="720" y="94" /><use href="#lamp" x="870" y="94" /></g>
        <path d="M102 94h36M252 94h36M402 94h36M552 94h36M702 94h36M852 94h36" stroke="#fffbe8" stroke-width="8" stroke-linecap="round" />
    </g>

    {{-- Shadows on the floor --}}
    <g fill="#14295c" opacity=".16"><ellipse class="waiting" cx="122" cy="431" rx="78" ry="6" /><ellipse cx="236" cy="431" rx="34" ry="5" /><ellipse cx="334" cy="433" rx="42" ry="5" /></g>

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
    <path d="M396 424H3400v8H396z" fill="#2c4f9f" /><path class="lights" d="M396 424H3400" stroke="#8fe3ff" stroke-width="3" />
    <g class="desk-name" fill="#2563eb"><rect x="534" y="376" width="25" height="25" rx="7" /><path d="M546.5 381.5v14M539.5 388.5h14" stroke="#fff" stroke-width="4.5" stroke-linecap="round" /><text x="566" y="396" font-size="22" font-weight="700" letter-spacing="-.4">MediQueue</text></g>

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

    {{-- Front of the clinic: path, roof and sign --}}
    <path d="M-3000 440H4000V1000H-3000z" fill="var(--path)" />
    <path d="M-340 449-520 560M-190 449-310 560M-40 449-100 560M110 449 110 560M260 449 320 560M410 449 530 560M560 449 740 560M710 449 950 560M860 449 1160 560" stroke="#fff" stroke-width="2" opacity=".25" />
    <ellipse class="lights" cx="470" cy="449" rx="680" ry="60" fill="url(#spill)" />
    <path d="M-3000 440H4000v9H-3000z" fill="var(--frame)" />
    <g class="on-wall">
        <path d="M-40 70h12V442h-12z" fill="var(--frame)" />
        <path d="M-70 60H3400V76H-70z" fill="var(--frame)" /><path d="M-70 71H3400v5H-70z" fill="#2563eb" />
        <path d="M508 44v18M632 44v18" stroke="var(--frame)" stroke-width="5" />
        <g class="lights" fill="none" stroke="#7fb0ff"><rect x="464" y="-18" width="212" height="64" rx="13" stroke-width="14" opacity=".22" /><rect x="464" y="-18" width="212" height="64" rx="13" stroke-width="30" opacity=".12" /></g>
        <rect x="464" y="-18" width="212" height="64" rx="13" fill="#14295c" /><rect x="468" y="-14" width="204" height="56" rx="10" fill="none" stroke="#7fb0ff" stroke-width="2" />
        <rect x="476" y="-6" width="40" height="40" rx="9" fill="#2563eb" /><path d="M496 3v22M485 14h22" stroke="#fff" stroke-width="7" stroke-linecap="round" />
        <text x="528" y="10" fill="#fff" font-size="16" font-weight="600">Lapu-Lapu City</text>
        <text x="528" y="30" fill="#fff" font-size="16" font-weight="600">College Clinic</text>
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
