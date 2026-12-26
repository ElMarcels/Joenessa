# Fòrum dera Joenessa · Agenda Jove

Primera versión de la agenda juvenil del Valle de Arán. La web muestra actividades, novedades, oportunidades y recursos publicados desde un panel privado.

## Requisitos

- Python 3.12 o posterior
- `pip`

## Puesta en marcha local

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python manage.py migrate
export DJANGO_OWNER_USERNAME='joenessa-owner'
export DJANGO_OWNER_PASSWORD='elige-una-contraseña-segura'
python manage.py crear_owner
python manage.py runserver
```

Abre `http://127.0.0.1:8000/` para ver la agenda y `http://127.0.0.1:8000/gestio/` para entrar en gestión. La orden `crear_owner` necesita `DJANGO_OWNER_PASSWORD`; crea un superusuario solo si todavía no existe y nunca reemplaza la contraseña de una cuenta existente. En el panel se pueden crear publicaciones, dejarlas como borrador, publicarlas y gestionar otros usuarios.

## Configuración para despliegue

Configura `DJANGO_SECRET_KEY` con un valor aleatorio privado y `DJANGO_ALLOWED_HOSTS` con los dominios reales antes de exponer la aplicación. `DEBUG` permanece desactivado aunque `DJANGO_DEBUG` esté configurada. No publiques la contraseña del owner ni guardes secretos en el repositorio. La configuración de ejemplo está en `.env.example`; la aplicación no carga ese archivo automáticamente.

## Comprobaciones

```bash
python manage.py check
python manage.py test
```