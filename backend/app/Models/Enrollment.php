<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Enrollment extends Model
{
    public $timestamps = false;

    protected $fillable = ['student_id', 'course_id', 'date'];

    protected $casts = ['date' => 'datetime'];

    public function course() { return $this->belongsTo(Course::class); }
}
