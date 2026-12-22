<?php

/*
| The student chatbot, "Doctor Cat".
|
| This file has the words that the chatbot looks for. What it says back is in
| lang/en/chatbot.php, lang/tl/chatbot.php and lang/ceb/chatbot.php.
|
| Write keywords in small letters without punctuation: "can't" becomes "cant"
| and "mag-book" becomes "mag book". A * at the end matches the start of a
| word, so "vomit*" also finds "vomiting".
*/

return [

    'languages' => ['en' => 'English', 'tl' => 'Tagalog', 'ceb' => 'Bisaya'],

    /*
    | Optional AI for questions that have no prepared answer. It is off until
    | CHATBOT_AI=cloudflare is set in .env. Cloudflare Workers AI has a free daily
    | allowance. Only the typed question is sent, never appointments, records or
    | the student's name. Health questions are answered here and are never sent.
    */
    'ai' => [
        'driver' => env('CHATBOT_AI', 'off'),
        'account' => env('CLOUDFLARE_ACCOUNT_ID'),
        'token' => env('CLOUDFLARE_AI_TOKEN'),
        'model' => env('CLOUDFLARE_AI_MODEL', '@cf/aisingapore/gemma-sea-lion-v4-27b-it'),
        // AI answers each student can get in one day.
        'daily_limit' => (int) env('CHATBOT_AI_DAILY_LIMIT', 20),
    ],

    // Words that show the language of a question, so the answer can use it too.
    'language_words' => [
        'tl' => ['paano', 'papaano', 'kailan', 'ano', 'anong', 'saan', 'nasaan', 'nandiyan', 'nandyan', 'ngayon', 'hindi', 'mayroon', 'meron', 'ilan', 'aking', 'po', 'pwede bang', 'masakit', 'gamot', 'salamat po', 'kumusta'],
        'ceb' => ['unsa', 'unsay', 'unsaon', 'giunsa', 'kanus a', 'kanusa', 'asa', 'naa', 'naay', 'karon', 'dili', 'akong', 'nako', 'og', 'ug', 'ganahan', 'tambal', 'hilanat', 'gilabdan', 'labad', 'maayong', 'pila na', 'pila pa'],
    ],

    // Checked first. The student is told to get help right away.
    'crisis' => [
        'suicide', 'suicidal', 'kill myself', 'end my life', 'want to die', 'wanna die', 'hurt myself', 'self harm',
        'magpakamatay', 'magpapakamatay', 'gusto ko nang mamatay', 'gusto ko na mamatay', 'ayoko nang mabuhay', 'ayaw ko nang mabuhay', 'saktan ang sarili',
        'maghikog', 'hikog', 'gusto na ko mamatay', 'gusto nako mamatay', 'patyon akong kaugalingon',
    ],

    'emergency' => [
        'emergency', 'cant breathe', 'cannot breathe', 'can not breathe', 'hard to breathe', 'difficulty breathing', 'trouble breathing', 'shortness of breath',
        'chest pain', 'chest hurts', 'unconscious', 'fainted', 'passed out', 'seizure', 'convulsion*', 'severe bleeding', 'heavy bleeding', 'bleeding a lot', 'wont stop bleeding', 'overdose', 'poison*', 'snake bite',
        'emerhensya', 'di makahinga', 'hindi makahinga', 'hirap huminga', 'nahihirapang huminga', 'masakit ang dibdib', 'masakit dibdib', 'sakit ng dibdib', 'nahimatay', 'hinimatay', 'nawalan ng malay', 'kombulsyon', 'nalason',
        'dili makaginhawa', 'di makaginhawa', 'lisod og ginhawa', 'lisod ug ginhawa', 'lisod mo ginhawa', 'sakit ang dughan', 'sakit akong dughan', 'nakuyapan', 'nawad an og panimuot', 'gikombulsyon', 'nahilo sa kaon',
    ],

    // Health questions: the chatbot sends the student to the nurse and gives no advice.
    'symptoms' => [
        'headache', 'head ache', 'fever', 'pain', 'pains', 'painful', 'hurt', 'hurts', 'ache', 'aching', 'sick', 'unwell', 'not feeling well', 'cough*', 'colds', 'a cold', 'flu', 'dizzy', 'dizziness', 'vomit*', 'nausea', 'nauseous', 'stomachache', 'stomach', 'diarrhea', 'rash', 'wound*', 'toothache', 'cramps', 'dysmenorrhea', 'bleeding', 'swollen', 'infect*', 'allerg*', 'asthma', 'symptom*', 'pregnan*', 'anxious', 'anxiety', 'depress*', 'stress*', 'panic attack',
        'medicine*', 'medication*', 'tablet*', 'paracetamol', 'biogesic', 'mefenamic', 'ibuprofen', 'antibiotic*', 'dosage', 'dose', 'diagnos*', 'disease', 'illness',
        'masakit', 'sumasakit', 'sakit', 'nilalagnat', 'lagnat', 'ubo', 'inuubo', 'sipon', 'nahihilo', 'hilo', 'nagsusuka', 'nasusuka', 'suka', 'sugat', 'gamot', 'buntis', 'allergy', 'hika', 'nagtatae', 'masama ang pakiramdam',
        'gisakit', 'nagsakit', 'hilanat', 'gihilantan', 'kalintura', 'gikalintura', 'sip on', 'gisip on', 'giubo', 'lipong', 'nalipong', 'gilipong', 'nagsuka', 'kasukaon', 'samad', 'tambal', 'mabdos', 'gilabdan', 'labad', 'kalibanga', 'gikalibanga', 'hubak', 'dili maayo akong gibati',
    ],

    /*
    | Topics are checked from top to bottom, and the first match answers. Keep
    | exact topics such as "cancel" above wide ones such as "book".
    |
    | links: pages offered below the answer (route name, and its label in the lang files).
    */
    'topics' => [

        'cancel' => [
            'keywords' => ['cancel*', 'ikansel', 'kansel*', 'i cancel', 'magkansela'],
            'links' => ['student.appointments' => 'appointments'],
        ],

        'reschedule' => [
            'keywords' => ['resched*', 'move my appointment', 'move my schedule', 'change my appointment', 'change my schedule', 'change the date', 'change the time', 'change date', 'change time', 'another date', 'ilipat', 'palitan ang oras', 'palitan ang petsa', 'baguhin', 'ibalhin', 'balhin', 'usbon', 'ilisan ang oras'],
            'links' => ['student.appointments' => 'appointments'],
        ],

        'letter' => [
            'keywords' => ['excuse letter*', 'excuse slip', 'excused', 'letter*', 'absent', 'absence', 'certificate*', 'medcert', 'med cert', 'sulat', 'liban'],
            'links' => ['student.appointments' => 'appointments'],
        ],

        'queue_help' => [
            'keywords' => ['how does the queue', 'how the queue', 'how do queue', 'how queue', 'get a queue number', 'get queue number', 'get my queue number', 'paano ang pila', 'paano makakuha ng queue', 'paano makakuha ng number', 'unsaon pagkuha og queue', 'unsaon pagkuha og number', 'unsaon ang pila'],
            'links' => [],
        ],

        'my_queue' => [
            'keywords' => ['queue*', 'my turn', 'ahead of me', 'now serving', 'my number', 'running late', 'pila ko', 'pila na', 'pila pa', 'sa pila', 'ang pila', 'akong pila', 'number ko', 'numero ko', 'akong number', 'akong numero', 'turn ko', 'akong turn', 'ilan pa', 'ako na ba', 'ako na ba ang sunod'],
            'links' => ['user.dashboard' => 'dashboard'],
        ],

        'free_times' => [
            'keywords' => ['times are free', 'time is free', 'times are available', 'time is available', 'available time*', 'available slot*', 'available date*', 'available schedule*', 'free time*', 'free slot*', 'open slot*', 'open time*', 'vacant', 'slot*', 'bakante', 'bakanteng oras', 'libreng oras', 'libre nga oras', 'anong oras pwede', 'unsang oras pwede'],
            'links' => ['student.appointments.create' => 'book'],
        ],

        'my_appointment' => [
            'keywords' => ['my appointment*', 'have an appointment', 'do i have a visit', 'may appointment ba', 'may appointment ako', 'naa koy appointment', 'naa ba koy appointment', 'my next', 'my visit', 'my booking', 'my schedule', 'my request', 'appointment status', 'status', 'approved', 'pending', 'appointment ko', 'schedule ko', 'aking appointment', 'akong appointment', 'akong schedule', 'akong sked', 'kanus a akong', 'naaprubahan', 'na approve', 'na approve na'],
            'links' => ['student.appointments' => 'appointments'],
        ],

        'book' => [
            'keywords' => ['book', 'booking', 'appointment*', 'set a schedule', 'make a schedule', 'mag book', 'pag book', 'magpa book', 'magpa schedule', 'magpaschedule', 'magpa sked', 'magpa check up', 'magpacheck up', 'magpa checkup', 'magpacheckup', 'check up', 'checkup', 'consult*', 'konsulta', 'magpakonsulta'],
            'links' => ['student.appointments.create' => 'book'],
        ],

        'history' => [
            'keywords' => ['medical history', 'history', 'my record*', 'medical record*', 'clinic record*', 'past visit*', 'result*', 'record ko', 'akong record*'],
            'links' => ['student.history' => 'history'],
        ],

        'profile' => [
            'keywords' => ['profile', 'my photo', 'profile picture', 'phone number', 'contact number', 'cellphone number', 'change my name', 'change my number', 'my details', 'my information'],
            'links' => ['student.profile' => 'profile'],
        ],

        'nurse' => [
            'keywords' => ['nurse*', 'nars', 'doctor*', 'doktor', 'who is on duty', 'on duty', 'naka duty'],
            'links' => ['student.nurse.schedule' => 'schedule'],
        ],

        'hours' => [
            'keywords' => ['open', 'opens', 'opening', 'close', 'closed', 'closes', 'hours', 'what time', 'what days', 'weekend*', 'saturday', 'sunday', 'bukas', 'sarado', 'anong oras', 'anong araw', 'oras', 'abli', 'abri', 'sirado', 'unsang oras', 'unsang adlawa', 'sabado', 'linggo', 'domingo'],
            'links' => ['student.nurse.schedule' => 'schedule'],
        ],

    ],

    // Small talk, checked last.
    'small_talk' => [
        'thanks' => ['thank*', 'thanks', 'thank you', 'ty', 'tysm', 'salamat*'],
        'hello' => ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'help', 'kumusta', 'kamusta', 'magandang umaga', 'magandang hapon', 'tulong', 'maayong buntag', 'maayong hapon', 'maayong adlaw', 'tabang'],
    ],

    // Topics shown as buttons.
    'suggestions' => ['my_appointment', 'my_queue', 'nurse', 'free_times', 'book', 'cancel', 'letter', 'hours'],

];
