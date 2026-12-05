<?php

namespace App\Http\Controllers;

use App\Models\Refund;
use App\Models\Invoice;
use App\Services\Billing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Invoices. A student sees and pays only their own; accountants and admins can read all of them. */
class InvoiceController extends Controller
{
    /** Newest first. Optional filter: /api/invoices?status=pending */
    public function index(Request $request): JsonResponse
    {
        $request->validate(['status' => 'sometimes|in:pending,paid,refunded']);
        $user = $request->user();

        $invoices = Invoice::with(['items', 'student:id,name'])
            ->when($user->role === 'student', fn ($query) => $query->where('student_id', $user->id))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->orderByDesc('date')->orderByDesc('id')
            ->get();

                // The newest refund request of each invoice (the ids grow, so the last one wins). A rejected request can be followed by a new one.
        $refunds = Refund::whereIn('invoice_id', $invoices->pluck('id'))->orderBy('id')->get()->keyBy('invoice_id');

        return response()->json([
            'invoices' => $invoices->map(fn (Invoice $invoice) => Billing::toApi($invoice) + [
                'studentName' => $invoice->student?->name,
                'refundStatus' => $refunds[$invoice->id]->status ?? null,
            ])->all(),
        ]);
    }

    /** Pay a pending invoice (the "Pay Later" ones). Somebody else's invoice answers 404, so its existence is not revealed. */
    public function pay(Request $request, int $invoice, Billing $billing): JsonResponse
    {
        $own = Invoice::where('student_id', $request->user()->id)->findOrFail($invoice);

        return response()->json(['message' => 'Payment successful', 'invoice' => Billing::toApi($billing->pay($own))]);
    }
}