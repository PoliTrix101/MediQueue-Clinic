<?php

// What the student chatbot says in English. Words that start with ":" are filled in by the system.
return [

    'weekdays' => [1 => 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    'days_from_to' => ':first to :last',
    'and' => 'and',

    'questions' => [
        'my_appointment' => 'When is my appointment?',
        'my_queue' => 'What is my queue number?',
        'nurse' => 'Is a nurse available?',
        'free_times' => 'What times are free?',
        'book' => 'How do I book?',
        'cancel' => 'How do I cancel?',
        'letter' => 'How do I get an excuse letter?',
        'hours' => 'When is the clinic open?',
    ],

    'links' => [
        'appointments' => 'My appointments',
        'book' => 'Book an appointment',
        'dashboard' => 'My dashboard',
        'history' => 'Medical history',
        'profile' => 'My profile',
        'schedule' => 'Nurse schedule',
    ],

    'answers' => [
        'cancel' => "Open My Appointments and press Cancel beside your visit.\n\nYou can cancel until the time of your visit. After that, please tell the clinic nurse.",
        'reschedule' => "Only the nurse can move a visit to another time.\n\nYou can also cancel your visit before its time and book a new one.",
        'letter' => "After the nurse completes your visit, open My Appointments and press Excuse letter beside it. Print it and have it signed.\n\nFor a medical certificate, please ask the clinic nurse.",
        'letter_staff' => 'Excuse letters in MediQueue are only for students. For other documents, please ask the clinic nurse.',
        'queue_help' => 'You get a queue number when the nurse approves your appointment. Students are seen in order of their appointment time.',
        'book' => "1. Open Book Appointment.\n2. Choose a date when a nurse is available, then a time.\n3. Write your reason and press Submit request.\n\nThe nurse will review it. You get a queue number once it is approved.",
        'history' => 'Your past clinic visits are in Medical History. For your privacy, I do not show medical records in this chat.',
        'profile' => 'You can change your photo, contact number and other details in My Profile.',
        'hours' => 'The clinic is open :days. Visits can be booked from :morning and :afternoon, on days when a nurse is available.',
    ],

    'appointment' => [
        'none' => 'You have no upcoming appointment. You can book one any time.',
        'next' => 'Your next visit is on :date at :time.',
        'pending' => 'Status: pending. The nurse has not approved it yet.',
        'approved' => 'Status: approved. Please arrive on time.',
        'in_consultation' => 'Status: it is your turn now.',
        'on_hold' => 'Status: on hold. The nurse has an emergency, please wait.',
        'moved' => 'The nurse moved this visit from :date.',
    ],

    'queue' => [
        'none' => 'You have no queue number because you have no upcoming appointment.',
        'pending' => 'You have no queue number yet. You will get one when the nurse approves your visit on :date at :time.',
        'number' => 'Your queue number is :number, for :date at :time.',
        'turn' => 'It is your turn now. Please go to the nurse.',
        'on_hold' => 'The nurse has an emergency, please wait. Your visit is on hold and not cancelled. The nurse will continue with you after it.',
        'next' => 'You are next.',
        'ahead' => 'Students ahead of you: :count.',
        'serving' => 'Now serving: :number.',
        'late' => 'The clinic is running late. Please wait, your schedule is still saved.',
    ],

    'nurse' => [
        'now' => 'Available right now: :names.',
        'busy' => 'With a student right now: :names.',
        'nobody' => 'No nurse is marked as available right now.',
        'days' => 'Next days with a nurse: :days.',
        'no_days' => 'No upcoming schedule is posted yet.',
    ],

    'free_times' => [
        'some' => 'Free times on :date: :times.',
        'more' => 'There are :count more on that day.',
        'none' => 'There are no free times right now. Please check again later or ask the clinic nurse.',
    ],

    'today' => 'today',
    'bubble' => 'Hi :name! Need help?',
    'hello' => 'Hi :name! I can help with your appointment, your queue number and using MediQueue. What do you want to know?',
    'thanks' => 'You are welcome! Take care.',
    'unknown' => 'Sorry, I do not know the answer to that. Please ask the clinic nurse, or choose one of these questions.',
    'symptoms' => "I am sorry you are not feeling well. I cannot give medical advice or suggest medicine, so please see the clinic nurse.\n\nIf it is serious or getting worse, go to the clinic now or call 911.",
    'see_nurse' => 'For how you are feeling, please talk to the clinic nurse. I cannot give medical advice.',
    'emergency' => "This may be an emergency. Do not wait for your queue number.\n\nGo to the clinic now or ask someone near you for help. If you are not in school, call 911.",
    'crisis' => "I am really glad you said this. You do not have to go through it alone.\n\nPlease talk to someone now: a person you trust, the clinic nurse, or the NCMH Crisis Hotline at 1553. If you are in danger, call 911.",
    'ai_note' => 'This answer is from AI and may be wrong. Please check with the clinic nurse.',

];
