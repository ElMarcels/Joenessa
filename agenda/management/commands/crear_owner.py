import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Crea el usuario owner inicial usando credenciales del entorno."

    def handle(self, *args, **options):
        username = os.getenv("DJANGO_OWNER_USERNAME", "joenessa-owner").strip()
        password = os.getenv("DJANGO_OWNER_PASSWORD", "")
        if not username:
            raise CommandError("DJANGO_OWNER_USERNAME no puede estar vacío.")
        if not password:
            raise CommandError("Define DJANGO_OWNER_PASSWORD antes de crear el owner.")

        user_model = get_user_model()
        owner, created = user_model.objects.get_or_create(
            username=username,
            defaults={"is_staff": True, "is_superuser": True, "is_active": True},
        )
        if created:
            owner.set_password(password)
            owner.save(update_fields=["password"])
            self.stdout.write(self.style.SUCCESS(f"Usuario owner '{username}' creado."))
        elif not owner.is_superuser:
            raise CommandError(f"El usuario '{username}' ya existe y no es superusuario.")
        else:
            self.stdout.write(f"El usuario '{username}' ya existe; no se modificaron sus datos.")