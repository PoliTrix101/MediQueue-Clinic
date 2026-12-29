<?php

return [

    // Printed at the top of excuse letters.
    'school' => env('CLINIC_SCHOOL_NAME', 'Lapu-Lapu City College'),

    // Printed under the Dean's signature line. When empty, the name is written by hand.
    'dean' => env('CLINIC_DEAN_NAME'),

    // Who answers questions about personal information, at the end of the privacy notice.
    'privacy_contact' => env('CLINIC_PRIVACY_CONTACT', 'Go to the school clinic, or to the admin who manages MediQueue.'),

    // Holidays in the Philippines with the same day every year, for the nurse's "Add holidays" button. Holy Week,
    // the Muslim holidays, local holidays and days that the President moves are different every year, so the nurse adds those.
    'holidays' => [
        "New Year's Day" => 'January 1',
        'Day of Valor' => 'April 9',
        'Labor Day' => 'May 1',
        'Independence Day' => 'June 12',
        'Ninoy Aquino Day' => 'August 21',
        'National Heroes Day' => 'last Monday of August',
        "All Saints' Day" => 'November 1',
        'Bonifacio Day' => 'November 30',
        'Immaculate Conception' => 'December 8',
        'Christmas Day' => 'December 25',
        'Rizal Day' => 'December 30',
        'Last day of the year' => 'December 31',
    ],

    // The monthly report counts what the nurse wrote as the complaint under these names. The words are
    // English, Filipino and Cebuano. "cough*" also finds "coughing". A visit can be under more than one name.
    'complaints' => [
        'Fever' => ['fever*', 'lagnat', 'nilalagnat', 'hilanat', 'gihilantan', 'kalintura', 'gikalintura'],
        'Headache' => ['headac*', 'head ache', 'head pain', 'migraine*', 'labad', 'gilabdan', 'sakit ulo', 'sakit sa ulo', 'sakit ang ulo', 'masakit ulo', 'masakit ang ulo', 'sakit utok', 'sakit sa utok'],
        'Dizziness or fainting' => ['dizz*', 'vertigo', 'faint*', 'collapse*', 'hilo', 'nahihilo', 'lipong', 'nalipong', 'gilipong', 'nakuyapan', 'nahimatay'],
        'Flu, cough or colds' => ['flu', 'influenza', 'cough*', 'cold', 'colds', 'runny nose', 'sore throat', 'sipon', 'sip on', 'gisip on', 'ubo', 'giubo', 'inuubo', 'sakit tutunlan', 'sakit sa tutunlan'],
        'Stomach pain, vomiting or diarrhea' => ['stomach*', 'tummy', 'abdominal', 'hyperacidity', 'diarrhea', 'lbm', 'vomit*', 'nausea', 'nauseous', 'tiyan', 'suka', 'nagsuka', 'nagsusuka', 'kasukaon', 'kalibanga', 'gikalibanga', 'nagtatae'],
        'Menstrual pain' => ['dysmenorrhea', 'menstrual', 'menstruation', 'period pain', 'puson', 'regla'],
        'Toothache' => ['tooth*', 'ngipon', 'ngipin'],
        'Body, back or muscle pain' => ['back pain', 'backache', 'body pain', 'body ache', 'muscle*', 'likod', 'bukobuko', 'buko buko'],
        'Asthma or hard to breathe' => ['asthma*', 'breath*', 'hika', 'hubak'],
        'Allergy or skin rash' => ['allerg*', 'rash*', 'itch*', 'hives', 'katol', 'pantal'],
        'High blood pressure' => ['high blood', 'highblood', 'hypertension', 'blood pressure', 'bp'],
        // Every visit that the nurse marked as an injury is here too.
        'Injury or wound' => ['injur*', 'wound*', 'cut', 'cuts', 'bruise*', 'sprain*', 'burn', 'burns', 'burned', 'bleed*', 'fracture*', 'sugat', 'samad', 'nasamdan', 'pilay', 'piang'],
    ],

];
