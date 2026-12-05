<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\User;

/**
 * Instructor revenue-share payouts, calculated from PAID COURSE invoices only:
 * pending invoices are not money yet, refunded ones were given back, and subscriptions
 * are not tied to one course. Each sale's share is rounded to cents, then summed.
 */
class PayoutReport
{
    public static function build(): array
    {
        $items = Invoice::where('status', 'paid')->where('type', 'course')
            ->with('items.course:id,instructor_id')->get()
            ->flatMap->items
            ->filter(fn ($item) => $item->course !== null); // a deleted course can no longer be attributed
        $byInstructor = $items->groupBy(fn ($item) => $item->course->instructor_id);

        $rows = User::where('role', 'instructor')->orderBy('id')->get()->map(function (User $instructor) use ($byInstructor) {
            $sales = $byInstructor->get($instructor->id, collect());
            $gross = round($sales->sum('price'), 2);
            $earned = round($sales->sum(fn ($item) => RevenueShare::of($item->price)), 2);

            return [
                'instructorId' => $instructor->id,
                'instructorName' => $instructor->name,
                'sales' => $sales->count(),
                'gross' => $gross,
                'earned' => $earned,
                'platform' => round($gross - $earned, 2),
            ];
        })->values();

        return [
            'generatedAt' => now()->toIso8601String(),
            'rows' => $rows,
            'totalGross' => round($rows->sum('gross'), 2),
            'totalEarned' => round($rows->sum('earned'), 2),
            'totalPlatform' => round($rows->sum('platform'), 2),
        ];
    }
}