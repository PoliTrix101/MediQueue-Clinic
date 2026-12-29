<?php

// What the student chatbot says in Tagalog. Words that start with ":" are filled in by the system.
return [

    'weekdays' => [1 => 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado', 'Linggo'],
    'days_from_to' => ':first hanggang :last',
    'and' => 'at',

    'questions' => [
        'my_appointment' => 'Kailan ang appointment ko?',
        'my_queue' => 'Ano ang queue number ko?',
        'nurse' => 'May nurse ba ngayon?',
        'free_times' => 'Anong oras ang bakante?',
        'book' => 'Paano mag-book?',
        'cancel' => 'Paano mag-cancel?',
        'letter' => 'Paano kumuha ng excuse letter?',
        'hours' => 'Kailan bukas ang clinic?',
    ],

    'links' => [
        'appointments' => 'Mga appointment ko',
        'book' => 'Mag-book ng appointment',
        'dashboard' => 'Dashboard ko',
        'history' => 'Medical history',
        'profile' => 'Profile ko',
        'schedule' => 'Schedule ng nurse',
    ],

    'answers' => [
        'cancel' => "Buksan ang My Appointments at pindutin ang Cancel sa tabi ng visit mo.\n\nPwede kang mag-cancel hanggang sa oras ng visit mo. Pagkatapos noon, sabihan ang clinic nurse.",
        'reschedule' => "Ang nurse lang ang pwedeng maglipat ng oras ng visit.\n\nPwede mo ring i-cancel ang visit mo bago ang oras nito at mag-book ng bago.",
        'letter' => "Kapag natapos na ng nurse ang visit mo, buksan ang My Appointments at pindutin ang Excuse letter sa tabi nito. I-print ito at papirmahan.\n\nPara sa medical certificate, magtanong sa clinic nurse.",
        'letter_staff' => 'Para sa mga estudyante lang ang excuse letter sa MediQueue. Para sa ibang dokumento, magtanong sa clinic nurse.',
        'queue_help' => 'Makakakuha ka ng queue number kapag na-approve ng nurse ang appointment mo. Ayon sa oras ng appointment ang pagkakasunod-sunod ng mga estudyante.',
        'book' => "1. Buksan ang Book Appointment.\n2. Pumili ng petsa na may nurse, tapos pumili ng oras.\n3. Isulat ang dahilan at pindutin ang Submit request.\n\nTitingnan ito ng nurse. Makakakuha ka ng queue number kapag approved na.",
        'history' => 'Nasa Medical History ang mga nakaraang visit mo sa clinic. Para sa privacy mo, hindi ko ipinapakita dito sa chat ang medical records.',
        'profile' => 'Pwede mong palitan ang photo, contact number at iba pang detalye mo sa My Profile.',
        'hours' => 'Bukas ang clinic :days. Pwedeng mag-book mula :morning at :afternoon, sa mga araw na may nurse.',
    ],

    'appointment' => [
        'none' => 'Wala kang paparating na appointment. Pwede kang mag-book kahit kailan.',
        'next' => 'Ang susunod mong visit ay sa :date, :time.',
        'pending' => 'Status: pending. Hindi pa ito na-approve ng nurse.',
        'approved' => 'Status: approved. Dumating sa tamang oras.',
        'in_consultation' => 'Status: ikaw na ngayon.',
        'on_hold' => 'Status: naka-hold muna. May emergency ang nurse, maghintay lang.',
        'moved' => 'Inilipat ng nurse ang visit na ito mula :date.',
    ],

    'queue' => [
        'none' => 'Wala kang queue number dahil wala kang paparating na appointment.',
        'pending' => 'Wala ka pang queue number. Makakakuha ka kapag na-approve ng nurse ang visit mo sa :date, :time.',
        'number' => 'Ang queue number mo ay :number, para sa :date, :time.',
        'turn' => 'Ikaw na! Pumunta na sa nurse.',
        'on_hold' => 'May emergency ang nurse, maghintay lang. Naka-hold lang ang visit mo at hindi cancelled. Babalikan ka ng nurse pagkatapos.',
        'next' => 'Ikaw na ang susunod.',
        'ahead' => 'Mga estudyanteng nauuna sa iyo: :count.',
        'serving' => 'Tinitingnan ngayon: :number.',
        'late' => 'Medyo naantala ang clinic. Maghintay lang, naka-save pa rin ang schedule mo.',
    ],

    'nurse' => [
        'now' => 'Available ngayon: :names.',
        'busy' => 'May kasamang estudyante ngayon: :names.',
        'nobody' => 'Walang nurse na naka-mark na available ngayon.',
        'days' => 'Mga susunod na araw na may nurse: :days.',
        'no_days' => 'Wala pang naka-post na susunod na schedule.',
    ],

    'free_times' => [
        'some' => 'Mga bakanteng oras sa :date: :times.',
        'more' => 'May :count pa sa araw na iyon.',
        'none' => 'Walang bakanteng oras ngayon. Tingnan ulit mamaya o magtanong sa clinic nurse.',
    ],

    'today' => 'ngayong araw',
    'bubble' => 'Hi :name! May maitutulong ba ako?',
    'hello' => 'Hi :name! Matutulungan kita sa appointment mo, queue number mo at paggamit ng MediQueue. Ano ang gusto mong malaman?',
    'thanks' => 'Walang anuman! Ingat ka.',
    'unknown' => 'Pasensya na, hindi ko alam ang sagot diyan. Magtanong sa clinic nurse, o pumili sa mga tanong na ito.',
    'symptoms' => "Pasensya na at masama ang pakiramdam mo. Hindi ako pwedeng magbigay ng medical advice o gamot, kaya magpatingin sa clinic nurse.\n\nKung malala o lumalala na, pumunta agad sa clinic o tumawag sa 911.",
    'see_nurse' => 'Tungkol sa nararamdaman mo, kausapin ang clinic nurse. Hindi ako pwedeng magbigay ng medical advice.',
    'emergency' => "Baka emergency ito. Huwag nang hintayin ang queue number mo.\n\nPumunta agad sa clinic o humingi ng tulong sa malapit sa iyo. Kung wala ka sa school, tumawag sa 911.",
    'crisis' => "Salamat at sinabi mo ito. Hindi mo kailangang harapin ito nang mag-isa.\n\nMakipag-usap sa isang tao ngayon: sa taong pinagkakatiwalaan mo, sa clinic nurse, o sa NCMH Crisis Hotline sa 1553. Kung nasa panganib ka, tumawag sa 911.",
    'ai_note' => 'Galing sa AI ang sagot na ito at maaaring mali. Kumpirmahin sa clinic nurse.',

];
