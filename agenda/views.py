from django.db.models import Q
from django.shortcuts import get_object_or_404, render

from .models import Publication


def index(request):
    publications = Publication.objects.filter(is_published=True)
    selected_kind = request.GET.get("tipus", "")
    search = request.GET.get("q", "").strip()

    if selected_kind in Publication.Kind.values:
        publications = publications.filter(kind=selected_kind)
    else:
        selected_kind = ""
    if search:
        publications = publications.filter(
            Q(title__icontains=search)
            | Q(summary__icontains=search)
            | Q(body__icontains=search)
            | Q(location__icontains=search)
        )
    return render(
        request,
        "agenda/index.html",
        {
            "publications": publications,
            "kinds": Publication.Kind.choices,
            "selected_kind": selected_kind,
            "search": search,
        },
    )


def detail(request, slug):
    publication = get_object_or_404(Publication, slug=slug, is_published=True)
    return render(request, "agenda/detail.html", {"publication": publication})