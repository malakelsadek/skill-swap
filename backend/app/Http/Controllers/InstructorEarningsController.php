<?php

namespace App\Http\Controllers;

use App\Models\InvoiceItem;
use App\Services\RevenueShare;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InstructorEarningsController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $sales = InvoiceItem::query()
            ->withCasts(['invoice_date' => 'datetime'])
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->join('courses', 'courses.id', '=', 'invoice_items.course_id')
            ->where('invoices.status', 'paid')
            ->where('invoices.type', 'course')
            ->when($user->role === 'instructor', fn ($query) => $query->where('courses.instructor_id', $user->id))
            ->orderByDesc('invoices.date')
            ->orderByDesc('invoice_items.id')
            ->get(['invoice_items.*', 'invoices.date as invoice_date', 'courses.title as course_title']);

        $rows = $sales->map(fn (InvoiceItem $sale) => [
            'id' => $sale->id,
            'invoiceId' => $sale->invoice_id,
            'courseTitle' => $sale->course_title,
            'date' => $sale->invoice_date->toIso8601String(),
            'price' => $sale->price,
            'share' => RevenueShare::of($sale->price),
        ]);
        $gross = round($rows->sum('price'), 2);
        $earned = round($rows->sum('share'), 2);

        return response()->json([
            'rate' => RevenueShare::RATE,
            'sales' => $rows->count(),
            'gross' => $gross,
            'earned' => $earned,
            'platform' => round($gross - $earned, 2),
            'rows' => $rows,
        ]);
    }
}
