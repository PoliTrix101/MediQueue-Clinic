<?php

namespace Database\Seeders;

use App\Models\StorageItem;
use Illuminate\Database\Seeder;

/**
 * The Cardio and Respiratory medicines from the clinic's "med inventory 2026" sheet,
 * as counted on August 28, 2026: php artisan db:seed --class=MedInventorySeeder
 *
 * The sheet gives only the month of expiry, so the last day of that month is used.
 * Rows of the same medicine are added together under the earliest expiry date.
 * Items that already exist are left alone, so newer counts are never overwritten.
 */
class MedInventorySeeder extends Seeder
{
    public function run(): void
    {
        // Name, brand, strength, unit, quantity, expiry date, classification, extra note
        $groups = [
            'Cardio' => [
                ['Clonidine Hydrochloride', 'Catapres', '75 mcg', 'tablets', 9, '2027-10-31', 'Alpha-agonist hypotensive agent'],
                ['Metoprolol Tartrate', 'Loprexo', '100 mg', 'tablets', 200, '2027-02-28', 'Selective beta blocking agent'],
                ['Simvastatin', 'Philstat', '50 mg', 'tablets', 200, '2028-06-30', 'HMG-CoA reductase inhibitor', 'Check the strength on the box: the sheet says 50 mg.'],
            ],
            'Respiratory' => [
                ['Lagundi Leaf', 'Plemex Forte', '600 mg', 'tablets', 76, '2027-01-31', 'Anti-cough / anti-asthma'],
                ['Dextromethorphan HBr + Phenylpropanolamine HCl + Paracetamol', 'Decolsin', '15 mg/25 mg/325 mg', 'capsules', 0, '2028-06-30', 'Antitussive / nasal decongestant / analgesic-antipyretic'],
                ['Carbocisteine + Zinc', 'Solmux Advance with Zinc', '500 mg/5 mg', 'capsules', 25, '2028-07-31', 'Mucolytic (breaks down phlegm)'],
                ['Ambroxol HCl', 'Couxin', '30 mg', 'tablets', 100, '2028-12-31', 'Mucolytic (breaks down phlegm)'],
                ['Guaifenesin', 'Robitussin', '200 mg', 'capsules', 21, '2027-03-31', 'Expectorant (thins mucus)'],
                ['Phenylephrine HCl + Chlorphenamine Maleate + Paracetamol + Zinc', 'Neozep Forte', null, 'tablets', 3, '2028-07-31', 'Nasal decongestant / anti-allergy / analgesic-antipyretic'],
                ['Salbutamol Sulfate', 'Salbusol', '100 mcg', 'inhalers', 2, '2028-03-31', 'Anti-asthma', '1 expires March 2028 and 1 expires August 2028.'],
                ['Benzydamine HCl + Cetylpyridinium Cl', 'Difflam', '3 mg/1.33 mg', 'lozenges', 2, '2026-10-31', 'NSAID / antiseptic'],
                ['Salbutamol Sulfate', 'Asmalin', '1 mg/mL', 'nebules', 4, '2028-02-29', 'Bronchodilator'],
                ['Salbutamol Sulfate', 'Ventomax', '2 mg', 'tablets', 486, '2027-02-28', 'Anti-asthma', '86 expire February 2027 and 400 expire October 2027.'],
                ['Sinupret Forte', null, null, 'tablets', 0, null, 'Treatment for inflamed paranasal sinuses'],
            ],
        ];

        foreach ($groups as $group => $medicines) {
            foreach ($medicines as $medicine) {
                [$name, $brand, $strength, $unit, $quantity, $expiresOn, $classification] = $medicine;

                StorageItem::firstOrCreate(['name' => $name, 'strength' => $strength], [
                    'type' => 'medicine',
                    'other_names' => $brand,
                    'unit' => $unit,
                    'quantity' => $quantity,
                    'low_stock_at' => 10,
                    'expires_on' => $expiresOn,
                    'used_for' => $classification,
                    'notes' => trim("{$group}. Counted August 28, 2026. " . ($medicine[7] ?? '')),
                ]);
            }
        }
    }
}
