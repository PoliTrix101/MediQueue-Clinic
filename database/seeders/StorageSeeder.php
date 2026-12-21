<?php

namespace Database\Seeders;

use App\Models\StorageItem;
use Illuminate\Database\Seeder;

/**
 * A starter list of common clinic items: php artisan db:seed --class=StorageSeeder
 *
 * Every quantity starts at 0, so nurses enter what they really have. The medicine
 * information is general adult guidance and must be checked by the clinic.
 * Items that already exist are left alone.
 */
class StorageSeeder extends Seeder
{
    public function run(): void
    {
        $medicines = [
            [
                'name' => 'Paracetamol', 'strength' => '500 mg', 'other_names' => 'Acetaminophen, Biogesic', 'unit' => 'tablets', 'low_stock_at' => 50,
                'used_for' => 'Fever, headache, toothache, body pain',
                'how_to_take' => 'Adults: 1 to 2 tablets every 4 to 6 hours when needed. No more than 8 tablets in 24 hours.',
                'side_effects' => 'Rare. Possible nausea or skin rash.',
                'warnings' => 'Too much can damage the liver. Ask about other medicines that also have paracetamol, such as cold and flu medicine. Take care with liver disease or regular alcohol use.',
            ],
            [
                'name' => 'Ibuprofen', 'strength' => '200 mg', 'other_names' => 'Advil, Medicol', 'unit' => 'capsules', 'low_stock_at' => 30,
                'used_for' => 'Pain, swelling, fever, period cramps',
                'how_to_take' => 'Adults: 1 to 2 capsules every 4 to 6 hours with food. No more than 6 capsules in 24 hours unless a doctor says so.',
                'side_effects' => 'Stomach pain, heartburn, nausea.',
                'warnings' => 'Do not give if dengue is suspected, because of the bleeding risk. Avoid with stomach ulcer, kidney disease, pregnancy, or allergy or asthma caused by aspirin or similar pain relievers.',
            ],
            [
                'name' => 'Mefenamic Acid', 'strength' => '500 mg', 'other_names' => 'Dolfenal, Ponstan', 'unit' => 'capsules', 'low_stock_at' => 30,
                'used_for' => 'Period cramps, toothache, pain',
                'how_to_take' => 'Prescription medicine. Adults: usually 1 capsule up to 3 times a day after food, for no more than 7 days.',
                'side_effects' => 'Stomach pain, diarrhea, nausea, dizziness.',
                'warnings' => 'Do not give if dengue is suspected, because of the bleeding risk. Avoid with stomach ulcer, kidney disease, pregnancy, or allergy or asthma caused by aspirin or similar pain relievers. Do not combine with ibuprofen.',
            ],
            [
                'name' => 'Cetirizine', 'strength' => '10 mg', 'other_names' => 'Virlix, Zyrtec', 'unit' => 'tablets', 'low_stock_at' => 20,
                'used_for' => 'Allergy, itching, hives, runny nose, sneezing',
                'how_to_take' => 'Adults: 1 tablet once a day.',
                'side_effects' => 'Sleepiness, dry mouth, headache.',
                'warnings' => 'Can cause sleepiness, so take care when driving. Avoid alcohol. People with kidney disease may need a lower dose.',
            ],
            [
                'name' => 'Loperamide', 'strength' => '2 mg', 'other_names' => 'Diatabs, Imodium', 'unit' => 'capsules', 'low_stock_at' => 20,
                'used_for' => 'Diarrhea',
                'how_to_take' => 'Adults: 2 capsules first, then 1 after each loose stool. No more than 4 capsules in 24 hours without a doctor\'s advice.',
                'side_effects' => 'Constipation, stomach cramps, dizziness.',
                'warnings' => 'Do not give if there is blood in the stool or a high fever. Too much can cause serious heart problems. Replace lost fluids as well.',
            ],
            [
                'name' => 'Meclizine', 'strength' => '25 mg', 'other_names' => 'Bonamine', 'unit' => 'tablets', 'low_stock_at' => 20,
                'used_for' => 'Motion sickness, dizziness, nausea',
                'how_to_take' => 'Adults: 1 to 2 tablets once a day. For travel, take it 1 hour before leaving.',
                'side_effects' => 'Sleepiness, dry mouth, blurred vision.',
                'warnings' => 'Can cause sleepiness, so take care when driving. Avoid alcohol. Ask a doctor first for people with glaucoma, asthma or prostate problems.',
            ],
            [
                'name' => 'Oral Rehydration Salts', 'strength' => null, 'other_names' => 'ORS, Hydrite', 'unit' => 'sachets', 'low_stock_at' => 20,
                'used_for' => 'Dehydration from diarrhea, vomiting or heat',
                'how_to_take' => 'Mix 1 sachet with the exact amount of clean water printed on the pack. Sip often. Throw away what is left after 24 hours.',
                'side_effects' => 'Rare. Possible vomiting if taken too fast.',
                'warnings' => 'Do not use less water than the pack says. Refer to a doctor if the person cannot drink, keeps vomiting or is very weak.',
            ],
        ];

        $others = [
            ['type' => 'supply', 'name' => 'Adhesive Bandage', 'other_names' => 'Band-Aid', 'unit' => 'pieces', 'low_stock_at' => 50, 'used_for' => 'Small cuts and wounds'],
            ['type' => 'supply', 'name' => 'Sterile Gauze Pad', 'unit' => 'pieces', 'low_stock_at' => 30, 'used_for' => 'Covering and cleaning wounds'],
            ['type' => 'supply', 'name' => 'Isopropyl Alcohol 70%', 'unit' => 'bottles', 'low_stock_at' => 5, 'used_for' => 'Cleaning hands and surfaces'],
            ['type' => 'supply', 'name' => 'Disposable Gloves', 'unit' => 'pairs', 'low_stock_at' => 30, 'used_for' => 'Protection when treating patients'],
            ['type' => 'supply', 'name' => 'Face Mask', 'unit' => 'pieces', 'low_stock_at' => 50, 'used_for' => 'Protection from coughs and colds'],
            ['type' => 'equipment', 'name' => 'Digital Thermometer', 'unit' => 'pieces', 'low_stock_at' => 1, 'used_for' => 'Checking body temperature'],
            ['type' => 'equipment', 'name' => 'Blood Pressure Monitor', 'other_names' => 'BP monitor', 'unit' => 'pieces', 'low_stock_at' => 1, 'used_for' => 'Checking blood pressure'],
        ];

        foreach ($medicines as $medicine) {
            StorageItem::firstOrCreate(['name' => $medicine['name'], 'strength' => $medicine['strength']], $medicine + ['type' => 'medicine']);
        }

        foreach ($others as $item) {
            StorageItem::firstOrCreate(['name' => $item['name']], $item);
        }
    }
}
