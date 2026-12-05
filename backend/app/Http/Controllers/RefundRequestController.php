<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\Refund;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * A student asking for their money back. Students only: the route group checks the role.
 * Accountants decide these requests on their own page (Member 4's /api/refunds).
 */
class RefundRequestController extends Controller
{
    /** The student's own requests, oldest first, so the LAST one for an invoice is the current one. */
    public function index(Request $request): JsonResponse
    {
        $refunds = Refund::where('student_id', $request->user()->id)->orderBy('id')->get();

        return response()->json(['refunds' => $refunds->map(fn (Refund $refund) => $this->toApi($refund))->all()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'invoiceId' => 'required|integer',
            'reason' => 'required|string|min:5|max:500',
        ]);

        $refund = DB::transaction(function () use ($request, $data) {
            // Somebody else's invoice answers 404. The row is locked, so a double click cannot create two requests.
            $invoice = Invoice::where('student_id', $request->user()->id)->lockForUpdate()->findOrFail($data['invoiceId']);

            abort_unless($invoice->status === 'paid', 422, 'Only paid invoices can be refunded');
            abort_if(
                Refund::where('invoice_id', $invoice->id)->whereIn('status', ['pending', 'approved'])->exists(),
                422,
                'A refund was already requested for this invoice',
            ); // after a rejection the student may ask again

            return Refund::create([
                'invoice_id' => $invoice->id,
                'student_id' => $invoice->student_id,
                'reason' => $data['reason'],
                'status' => 'pending',
                'date' => now(),
            ]);
        });

        return response()->json(['message' => 'Refund requested. An accountant will review it.', 'refund' => $this->toApi($refund)], 201);
    }

    private function toApi(Refund $refund): array
    {
        return [
            'id' => $refund->id,
            'invoiceId' => $refund->invoice_id,
            'studentId' => $refund->student_id,
            'reason' => $refund->reason,
            'status' => $refund->status,
            'date' => $refund->date->toIso8601String(),
        ];
    }
}