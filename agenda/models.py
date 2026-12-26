from django.db import models
from django.urls import reverse
from django.utils import timezone
from django.utils.text import slugify


class Publication(models.Model):
    class Kind(models.TextChoices):
        ACTIVITY = "activity", "Actividad"
        NEWS = "news", "Novedad"
        OPPORTUNITY = "opportunity", "Oportunidad"
        RESOURCE = "resource", "Recurso"

    title = models.CharField("título", max_length=180)
    slug = models.SlugField("dirección web", max_length=200, unique=True, blank=True)
    kind = models.CharField("tipo", max_length=20, choices=Kind.choices, default=Kind.ACTIVITY)
    summary = models.CharField("resumen", max_length=280)
    body = models.TextField("descripción")
    event_date = models.DateField("fecha de la actividad", blank=True, null=True)
    start_time = models.TimeField("hora", blank=True, null=True)
    location = models.CharField("lugar", max_length=180, blank=True)
    external_url = models.URLField("enlace externo", blank=True)
    is_published = models.BooleanField("publicada", default=False)
    created_by = models.ForeignKey(
        "auth.User",
        verbose_name="creada por",
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name="publications",
    )
    created_at = models.DateTimeField("creada", auto_now_add=True)
    updated_at = models.DateTimeField("actualizada", auto_now=True)

    class Meta:
        ordering = ("-created_at",)
        verbose_name = "publicación"
        verbose_name_plural = "publicaciones"

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.title) or "publicacion"
            slug = base_slug
            suffix = 2
            while Publication.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{suffix}"
                suffix += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def get_absolute_url(self):
        return reverse("agenda:detail", kwargs={"slug": self.slug})

    @property
    def is_upcoming(self):
        return self.event_date is not None and self.event_date >= timezone.localdate()