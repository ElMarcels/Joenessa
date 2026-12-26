from django.contrib import admin

from .models import Publication


@admin.register(Publication)
class PublicationAdmin(admin.ModelAdmin):
    list_display = ("title", "kind", "event_date", "is_published", "created_by", "updated_at")
    list_filter = ("kind", "is_published", "event_date")
    search_fields = ("title", "summary", "body", "location")
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = ("created_at", "updated_at")
    fieldsets = (
        ("Contenido", {"fields": ("title", "slug", "kind", "summary", "body")}),
        ("Detalles de actividad", {"fields": ("event_date", "start_time", "location", "external_url")}),
        ("Publicación", {"fields": ("is_published", "created_by", "created_at", "updated_at")}),
    )

    def save_model(self, request, obj, form, change):
        if not obj.created_by_id:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)


admin.site.site_header = "Fòrum dera Joenessa · Gestió"
admin.site.site_title = "Gestió Fòrum dera Joenessa"
admin.site.index_title = "Contingut i usuaris"