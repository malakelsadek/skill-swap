<?php

namespace App\Http\Controllers;

use App\Models\BudgetEntry;
use App\Models\Invoice;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * Refund approvals. Accountant and admin only. Students send the requests (Member 3).
 * Approving does three things in ONE transaction, so it can never be half done:
 * the refund becomes approved, the invoice becomes refunded, and every course on the invoice
 * adds a "refund" entry to its department's budget.
 */
class RefundController extends Controller
{
    public function index(): JsonResponse
    {
        $refunds = Refund::with('invoice.items.course:id,title')
            ->orderByRaw("status = 'pending' desc")->orderByDesc('id')->get();
        $students = User::whereIn('id', $refunds->pluck('student_id'))->pluck('name', 'id');

        return response()->json(['refunds' => $refunds->map(fn (Refund $r) => [
            'id' => $r->id,
            'invoiceId' => $r->invoice_id,
            'studentId' => $r->student_id,
            'studentName' => $students[$r->student_id] ?? "Student #{$r->student_id}",
            'reason' => $r->reason,
            'status' => $r->status,
            'date' => $r->date->toIso8601String(),
            'total' => $r->invoice?->total ?? 0,
            'courses' => $r->invoice ? $r->invoice->items->map(fn ($i) => $i->course?->title ?? 'Deleted course')->values() : [],
        ])]);
    }

    public function approve(Refund $refund): JsonResponse
    {
        $refund = DB::transaction(function () use ($refund) {
            $refund = Refund::lockForUpdate()->findOrFail($refund->id);
            abort_unless($refund->status === 'pending', 409, 'This request was already decided');

            $invoice = Invoice::with('items.course')->lockForUpdate()->findOrFail($refund->invoice_id);
            abort_unless($invoice->status === 'paid', 422, 'Only paid invoices can be refunded');

            foreach ($invoice->items as $item) {
                if ($item->course && $item->price > 0) {
                    BudgetEntry::create([
                        'department' => $item->course->category,
                        'type' => 'refund',
                        'amount' => $item->price,
                        'date' => now()->toDateString(),
                        'note' => "Refund for invoice #{$invoice->id}: {$item->course->title}",
                    ]);
                }
            }
            $invoice->update(['status' => 'refunded']);
            $refund->update(['status' => 'approved']);

            return $refund;
        });

        return response()->json(['message' => 'Refund approved', 'refund' => ['id' => $refund->id, 'status' => $refund->status]]);
    }

    public function reject(Refund $refund): JsonResponse
    {
        $refund = DB::transaction(function () use ($refund) {
            $refund = Refund::lockForUpdate()->findOrFail($refund->id);
            abort_unless($refund->status === 'pending', 409, 'This request was already decided');
            $refund->update(['status' => 'rejected']);

            return $refund;
        });

        return response()->json(['message' => 'Refund rejected', 'refund' => ['id' => $refund->id, 'status' => $refund->status]]);
    }
}