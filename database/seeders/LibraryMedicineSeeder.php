<?php

namespace Database\Seeders;

use App\Models\LibraryMedicine;
use Illuminate\Database\Seeder;

/**
 * The starter medicines of Educational Horror Mode. The migration runs this once. To bring back
 * one that was deleted: php artisan db:seed --class=LibraryMedicineSeeder
 *
 * After that the admin changes them on the page "Game Medicines". Medicines that already
 * exist are left alone.
 */
class LibraryMedicineSeeder extends Seeder
{
    public function run(): void
    {
        // Name, drug class, definition (the answer in the game), common use (only on the page of the book)
        $medicines = [
            ['Paracetamol', 'Analgesic, antipyretic', 'Relieves mild to moderate pain and reduces fever', 'Headache, toothache, body pain and fever'],
            ['Ibuprofen', 'NSAID', 'Reduces pain, fever and inflammation', 'Period cramps, sprains, swelling and headache'],
            ['Amoxicillin', 'Penicillin antibiotic', 'Treats certain bacterial infections', 'Ear, throat and chest infections caused by bacteria'],
            ['Cetirizine', 'Antihistamine', 'Relieves allergy symptoms such as sneezing and itching', 'Hay fever, hives and other allergies'],
            ['Salbutamol', 'Bronchodilator', 'Relaxes airway muscles to relieve wheezing', 'Asthma and other illnesses that narrow the airways'],
            ['Omeprazole', 'Proton pump inhibitor', 'Reduces stomach acid production', 'Heartburn, acid reflux and stomach ulcers'],
            ['Metformin', 'Biguanide antidiabetic', 'Lowers blood sugar in type 2 diabetes', 'Type 2 diabetes, together with diet and exercise'],
            ['Losartan', 'Angiotensin receptor blocker', 'Lowers blood pressure', 'High blood pressure'],
            ['Furosemide', 'Loop diuretic', 'Removes excess fluid by increasing urination', 'Swelling from heart, liver or kidney disease'],
            ['Warfarin', 'Anticoagulant', 'Helps prevent harmful blood clots', 'Blood clots in the legs or lungs, and some heart rhythm problems'],
        ];

        foreach ($medicines as [$name, $class, $definition, $use]) {
            LibraryMedicine::firstOrCreate(['name' => $name], ['drug_class' => $class, 'definition' => $definition, 'common_use' => $use]);
        }
    }
}
