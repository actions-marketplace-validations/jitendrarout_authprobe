<?php
use Illuminate\Support\Facades\Route;
Route::group(['namespace' => 'Api'], function () {
    Route::post('users/login', 'AuthController@login');
    Route::match(['put', 'patch'], 'user', 'UserController@update')->middleware('auth:api');
    Route::resource('articles', 'ArticleController', ['except' => ['create', 'edit']]);
    Route::resource('articles/{article}/comments', 'CommentController', ['only' => ['index', 'destroy']]);
});
Route::prefix('admin')->middleware(['auth:api', 'role:admin'])->group(function () {
    Route::apiResource('widgets', 'WidgetController');
});
