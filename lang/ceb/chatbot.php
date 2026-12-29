<?php

// What the student chatbot says in Bisaya. Words that start with ":" are filled in by the system.
return [

    'weekdays' => [1 => 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado', 'Domingo'],
    'days_from_to' => ':first hangtod :last',
    'and' => 'ug',

    'questions' => [
        'my_appointment' => 'Kanus-a akong appointment?',
        'my_queue' => 'Unsa akong queue number?',
        'nurse' => 'Naa bay nurse karon?',
        'free_times' => 'Unsang orasa ang bakante?',
        'book' => 'Unsaon pag-book?',
        'cancel' => 'Unsaon pag-cancel?',
        'letter' => 'Unsaon pagkuha og excuse letter?',
        'hours' => 'Kanus-a abli ang clinic?',
    ],

    'links' => [
        'appointments' => 'Akong mga appointment',
        'book' => 'Mag-book og appointment',
        'dashboard' => 'Akong dashboard',
        'history' => 'Medical history',
        'profile' => 'Akong profile',
        'schedule' => 'Schedule sa nurse',
    ],

    'answers' => [
        'cancel' => "Ablihi ang My Appointments ug pinduta ang Cancel tapad sa imong visit.\n\nMaka-cancel ka hangtod sa oras sa imong visit. Human ana, sultihi ang clinic nurse.",
        'reschedule' => "Ang nurse ra ang makabalhin sa oras sa visit.\n\nPwede sab nimo i-cancel ang imong visit sa dili pa ang oras niini ug mag-book og bag-o.",
        'letter' => "Kung nahuman na sa nurse ang imong visit, ablihi ang My Appointments ug pinduta ang Excuse letter tapad niini. I-print kini ug papirmahi.\n\nPara sa medical certificate, pangutana sa clinic nurse.",
        'letter_staff' => 'Para ra sa mga estudyante ang excuse letter sa MediQueue. Para sa ubang dokumento, pangutana sa clinic nurse.',
        'queue_help' => 'Makakuha ka og queue number kung ma-approve na sa nurse ang imong appointment. Ang han-ay sa mga estudyante kay base sa oras sa ilang appointment.',
        'book' => "1. Ablihi ang Book Appointment.\n2. Pagpili og petsa nga naay nurse, dayon pagpili og oras.\n3. Isulat ang rason ug pinduta ang Submit request.\n\nTan-awon kini sa nurse. Makakuha ka og queue number kung approved na.",
        'history' => 'Naa sa Medical History ang imong mga miaging visit sa clinic. Para sa imong privacy, dili nako ipakita dinhi sa chat ang medical records.',
        'profile' => 'Pwede nimo usbon ang imong photo, contact number ug ubang detalye sa My Profile.',
        'hours' => 'Abli ang clinic :days. Pwede mag-book gikan :morning ug :afternoon, sa mga adlaw nga naay nurse.',
    ],

    'appointment' => [
        'none' => 'Wala kay umaabot nga appointment. Pwede ka mag-book bisan kanus-a.',
        'next' => 'Ang imong sunod nga visit kay sa :date, :time.',
        'pending' => 'Status: pending. Wala pa kini ma-approve sa nurse.',
        'approved' => 'Status: approved. Palihog abot sa saktong oras.',
        'in_consultation' => 'Status: ikaw na karon.',
        'on_hold' => 'Status: naka-hold usa. Naay emergency ang nurse, paghulat lang.',
        'moved' => 'Gibalhin sa nurse kini nga visit gikan sa :date.',
    ],

    'queue' => [
        'none' => 'Wala kay queue number kay wala kay umaabot nga appointment.',
        'pending' => 'Wala pa kay queue number. Makakuha ka kung ma-approve sa nurse ang imong visit sa :date, :time.',
        'number' => 'Ang imong queue number kay :number, para sa :date, :time.',
        'turn' => 'Ikaw na! Adto na sa nurse.',
        'on_hold' => 'Naay emergency ang nurse, paghulat lang. Naka-hold lang ang imong visit ug dili cancelled. Balikan ka sa nurse pagkahuman.',
        'next' => 'Ikaw na ang sunod.',
        'ahead' => 'Mga estudyante nga nauna nimo: :count.',
        'serving' => 'Gitan-aw karon: :number.',
        'late' => 'Nalangan gamay ang clinic. Paghulat lang, naka-save gihapon ang imong schedule.',
    ],

    'nurse' => [
        'now' => 'Available karon: :names.',
        'busy' => 'Naay gitan-aw nga estudyante karon: :names.',
        'nobody' => 'Walay nurse nga naka-mark nga available karon.',
        'days' => 'Sunod nga mga adlaw nga naay nurse: :days.',
        'no_days' => 'Wala pay naka-post nga sunod nga schedule.',
    ],

    'free_times' => [
        'some' => 'Mga bakante nga oras sa :date: :times.',
        'more' => 'Naa pay :count ana nga adlaw.',
        'none' => 'Walay bakante nga oras karon. Tan-awa balik unya o pangutana sa clinic nurse.',
    ],

    'today' => 'karong adlawa',
    'bubble' => 'Hi :name! Naa ba koy ikatabang?',
    'hello' => 'Hi :name! Makatabang ko sa imong appointment, queue number ug paggamit sa MediQueue. Unsa imong gusto mahibaw-an?',
    'thanks' => 'Walay sapayan! Amping.',
    'unknown' => 'Pasayloa ko, wala ko kahibalo sa tubag ana. Pangutana sa clinic nurse, o pagpili niini nga mga pangutana.',
    'symptoms' => "Pasayloa ko nga dili maayo imong gibati. Dili ko pwede mohatag og medical advice o tambal, busa palihog adto sa clinic nurse.\n\nKung grabe na o nagkagrabe, adto dayon sa clinic o tawag sa 911.",
    'see_nurse' => 'Bahin sa imong gibati, pakigsulti sa clinic nurse. Dili ko pwede mohatag og medical advice.',
    'emergency' => "Basin emergency kini. Ayaw na hulata ang imong queue number.\n\nAdto dayon sa clinic o pangayo og tabang sa duol nimo. Kung wala ka sa school, tawag sa 911.",
    'crisis' => "Salamat nga gisulti nimo kini. Dili nimo kinahanglan nga atubangon kini nga mag-inusara.\n\nPakigsulti sa usa ka tawo karon: sa tawo nga imong gisaligan, sa clinic nurse, o sa NCMH Crisis Hotline sa 1553. Kung naa ka sa peligro, tawag sa 911.",
    'ai_note' => 'Gikan sa AI kini nga tubag ug basin sayop. Kumpirmaha sa clinic nurse.',

];
