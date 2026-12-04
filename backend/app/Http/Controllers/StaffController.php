<?php

namespace App\Http\Controllers;

use App\Models\Staff;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Staff payroll. Accountant and admin only (see routes/api.php). Field names match the Angular Staff model. */
class StaffController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['staff' => Staff::orderBy('id')->get()->map(fn (Staff $s) => $this->toApi($s))]);
    }

    public function store(Request $request): JsonResponse
    {
        $staff = Staff::create($this->columns($this->validated($request)));

        return response()->json(['message' => 'Staff member added', 'staff' => $this->toApi($staff)], 201);
    }

    public function update(Request $request, Staff $staff): JsonResponse
    {
        $staff->update($this->columns($this->validated($request)));

        return response()->json(['message' => 'Staff member saved', 'staff' => $this->toApi($staff)]);
    }

    public function destroy(Staff $staff): JsonResponse
    {
        $staff->delete();

        return response()->json(['message' => 'Staff member deleted']);
    }

    /** Monthly salary report as JSON: one line per employee plus the total. */
    public function report(Request $request): JsonResponse
    {
        $month = $request->validate(['month' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']])['month'];
        $lines = Staff::orderBy('id')->get()->map(fn (Staff $s) => $this->toApi($s) + ['net' => $this->net($s)])->values();

        return response()->json([
            'month' => $month,
            'generatedAt' => now()->toIso8601String(),
            'lines' => $lines,
            'totalNet' => round($lines->sum('net'), 2),
        ]);
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'role' => ['required', 'string', 'max:100'],
            'baseSalary' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'allowances' => ['sometimes', 'numeric', 'min:0', 'max:99999999'],
            'deductions' => ['sometimes', 'numeric', 'min:0', 'max:99999999'],
        ]);
        if (($data['deductions'] ?? 0) > $data['baseSalary'] + ($data['allowances'] ?? 0)) {
            abort(422, 'Deductions cannot be more than salary plus allowances');
        }

        return $data;
    }

    private function columns(array $data): array
    {
        return [
            'name' => trim($data['name']),
            'role' => trim($data['role']),
            'base_salary' => $data['baseSalary'],
            'allowances' => $data['allowances'] ?? 0,
            'deductions' => $data['deductions'] ?? 0,
        ];
    }

    private function net(Staff $s): float
    {
        return round($s->base_salary + $s->allowances - $s->deductions, 2);
    }

    private function toApi(Staff $s): array
    {
        return [
            'id' => $s->id, 'name' => $s->name, 'role' => $s->role,
            'baseSalary' => $s->base_salary, 'allowances' => $s->allowances, 'deductions' => $s->deductions,
        ];
    }
}