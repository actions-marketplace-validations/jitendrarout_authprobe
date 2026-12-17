from django.urls import path, re_path, include
urlpatterns = [
    path('articles/<int:year>/', views.y),
    re_path(r'^legacy/(?P<id>\d+)/$', views.l),
    path('', views.index),
    path('api/', include('app.urls')),
]
