<?php
Route::get('/laravel/home', [HomeController::class, 'index']);
Route::post('/laravel/save', fn() => 1);
Route::prefix('v1')->group(function () {});
