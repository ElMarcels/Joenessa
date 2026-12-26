from django.contrib import admin
from django.urls import include, path


urlpatterns = [
    path("gestio/", admin.site.urls),
    path("", include("agenda.urls")),
]