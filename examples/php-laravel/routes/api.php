<?php

use App\Http\Controllers\ItemController;
use Illuminate\Support\Facades\Route;

Route::get('/api/public/health', fn () => ['ok' => true]);
Route::get('/api/items/{id}', [ItemController::class, 'show'])->middleware('jwt');
Route::post('/api/items', [ItemController::class, 'store'])->middleware('jwt');
Route::put('/api/items/{id}', [ItemController::class, 'update'])->middleware('jwt');
Route::delete('/api/items/{id}', [ItemController::class, 'destroy'])->middleware('jwt:admin');
Route::get('/api/admin/stats', [ItemController::class, 'stats'])->middleware('jwt:admin');
Route::get('/api/shadow', [ItemController::class, 'shadow']); // forgot ->middleware('jwt')
