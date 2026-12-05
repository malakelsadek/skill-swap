<?php

namespace App\Http\Controllers;

use App\Models\BudgetEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Department budget (Design, Business, Programming). Accountant and admin only. */
class BudgetController extends Controller
{
    private const DEPARTMENTS = ['Design', 'Business', 'Programming'];
    private const TYPES = ['income', 'expense', 'marketing', 'refund'];

    /** All entries plus the per-department summary the chart uses. */
    public function index(): JsonResponse
    {
        $entries = BudgetEntry::orderBy('id')->get();

        $summary = collect(self::DEPARTMENTS)->map(function (string $department) use ($entries) {
            $sum = fn (string $type) => round($entries->where('department', $department)->where('type', $type)->sum('amount'), 2);
            [$income, $expenses, $marketing, $refunds] = [$sum('income'), $sum('expense'), $sum('marketing'), $sum('refund')];

            return [
                'department' => $department, 'income' => $income, 'expenses' => $expenses,
                'marketing' => $marketing, 'refunds' => $refunds,
                'net' => round($income - $expenses - $marketing - $refunds, 2),
            ];
        })->values();

        return response()->json(['entries' => $entries->map(fn (BudgetEntry $e) => $this->toApi($e)), 'summary' => $summary]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'department' => ['required', Rule::in(self::DEPARTMENTS)],
            'type' => ['required', Rule::in(self::TYPES)],
            'amount' => ['required', 'numeric', 'gt:0', 'max:9999999999'],
            'date' => ['required', 'date_format:Y-m-d'],
            'note' => ['required', 'string', 'max:255'],
        ]);
        $data['note'] = trim($data['note']);

        return response()->json(['message' => 'Budget entry added', 'entry' => $this->toApi(BudgetEntry::create($data))], 201);
    }

    public function destroy(BudgetEntry $budgetEntry): JsonResponse
    {
        $budgetEntry->delete();

        return response()->json(['message' => 'Budget entry deleted']);
    }

    private function toApi(BudgetEntry $e): array
    {
        return [
            'id' => $e->id, 'department' => $e->department, 'type' => $e->type,
            'amount' => $e->amount, 'date' => $e->date->format('Y-m-d'), 'note' => $e->note,
        ];
    }
}