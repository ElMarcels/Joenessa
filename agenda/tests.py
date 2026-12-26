import os
import subprocess
import sys
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from django.urls import reverse

from .models import Publication


class VercelSettingsTests(TestCase):
    def test_debug_cannot_be_enabled_by_environment_variable(self):
        environment = os.environ.copy()
        for variable in ("VERCEL", "VERCEL_URL", "VERCEL_ENV"):
            environment.pop(variable, None)
        environment.update(
            {
                "DJANGO_SETTINGS_MODULE": "config.settings",
                "DJANGO_DEBUG": "True",
            }
        )
        output = subprocess.check_output(
            [
                sys.executable,
                "-c",
                "from django.conf import settings; print(settings.DEBUG)",
            ],
            env=environment,
            text=True,
        )

        self.assertEqual(output.strip(), "False")

    def test_vercel_ignores_insecure_django_overrides(self):
        environment = os.environ.copy()
        environment.update(
            {
                "DJANGO_SETTINGS_MODULE": "config.settings",
                "VERCEL": "1",
                "VERCEL_URL": "joenessa-preview.vercel.app",
                "VERCEL_PROJECT_PRODUCTION_URL": "joenessa.vercel.app",
                "DJANGO_DEBUG": "True",
                "DJANGO_ALLOWED_HOSTS": "wrong.example",
            }
        )
        output = subprocess.check_output(
            [
                sys.executable,
                "-c",
                "from django.conf import settings; "
                "print(settings.DEBUG); "
                "print(','.join(settings.ALLOWED_HOSTS))",
            ],
            env=environment,
            text=True,
        )
        debug, hosts = output.splitlines()

        self.assertEqual(debug, "False")
        self.assertEqual(
            set(hosts.split(",")),
            {
                "wrong.example",
                "joenessa-preview.vercel.app",
                "joenessa.vercel.app",
            },
        )


class PublicAgendaTests(TestCase):
    def setUp(self):
        self.published = Publication.objects.create(
            title="Taller de montaña",
            summary="Una actividad al aire libre.",
            body="Descripción del taller.",
            kind=Publication.Kind.ACTIVITY,
            is_published=True,
        )
        self.draft = Publication.objects.create(
            title="Borrador interno",
            summary="Todavía no publicar.",
            body="Contenido de prueba.",
        )

    def test_index_only_shows_published_items(self):
        response = self.client.get(reverse("agenda:index"))

        self.assertContains(response, self.published.title)
        self.assertNotContains(response, self.draft.title)

    def test_unpublished_item_detail_returns_404(self):
        response = self.client.get(self.draft.get_absolute_url())

        self.assertEqual(response.status_code, 404)

    def test_type_filter_only_returns_matching_publications(self):
        Publication.objects.create(
            title="Beca joven",
            summary="Una oportunidad.",
            body="Detalles.",
            kind=Publication.Kind.OPPORTUNITY,
            is_published=True,
        )

        response = self.client.get(reverse("agenda:index"), {"tipus": Publication.Kind.ACTIVITY})

        self.assertContains(response, self.published.title)
        self.assertNotContains(response, "Beca joven")

    def test_search_matches_location(self):
        self.published.location = "Vielha"
        self.published.save()

        response = self.client.get(reverse("agenda:index"), {"q": "Vielha"})

        self.assertContains(response, self.published.title)
        self.assertNotContains(response, self.draft.title)


class OwnerBootstrapTests(TestCase):
    @patch.dict(os.environ, {"DJANGO_OWNER_USERNAME": "joenessa-owner", "DJANGO_OWNER_PASSWORD": "Test-Owner-Password-123!"})
    def test_bootstrap_creates_owner_superuser(self):
        call_command("crear_owner", verbosity=0)

        owner = get_user_model().objects.get(username="joenessa-owner")
        self.assertTrue(owner.is_staff)
        self.assertTrue(owner.is_superuser)
        self.assertTrue(owner.check_password("Test-Owner-Password-123!"))

    @patch.dict(os.environ, {"DJANGO_OWNER_USERNAME": "joenessa-owner", "DJANGO_OWNER_PASSWORD": "Test-Owner-Password-123!"})
    def test_owner_can_sign_in_to_management_panel(self):
        call_command("crear_owner", verbosity=0)

        self.assertTrue(self.client.login(username="joenessa-owner", password="Test-Owner-Password-123!"))
        response = self.client.get("/gestio/")

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, reverse("admin:agenda_publication_changelist"))

    @patch.dict(os.environ, {"DJANGO_OWNER_USERNAME": "joenessa-owner", "DJANGO_OWNER_PASSWORD": ""})
    def test_bootstrap_requires_owner_password(self):
        with self.assertRaisesMessage(CommandError, "DJANGO_OWNER_PASSWORD"):
            call_command("crear_owner", verbosity=0)

    @patch.dict(os.environ, {"DJANGO_OWNER_USERNAME": "joenessa-owner", "DJANGO_OWNER_PASSWORD": "Test-Owner-Password-123!"})
    def test_bootstrap_does_not_reset_existing_owner_password(self):
        user_model = get_user_model()
        user_model.objects.create_superuser(username="joenessa-owner", email="", password="Initial-Password-123!")

        call_command("crear_owner", verbosity=0)

        owner = user_model.objects.get(username="joenessa-owner")
        self.assertTrue(owner.check_password("Initial-Password-123!"))

    @patch.dict(os.environ, {"DJANGO_OWNER_USERNAME": "joenessa-owner", "DJANGO_OWNER_PASSWORD": "Test-Owner-Password-123!"})
    def test_bootstrap_rejects_existing_non_superuser(self):
        get_user_model().objects.create_user(username="joenessa-owner", password="Initial-Password-123!")

        with self.assertRaisesMessage(CommandError, "no es superusuario"):
            call_command("crear_owner", verbosity=0)