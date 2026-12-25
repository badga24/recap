import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from recap import base
from recap.serveur import creer_app


@pytest.fixture
def client(tmp_path):
    """L'app sur une base neuve, avec un événement « Sortie »."""
    with TestClient(creer_app(tmp_path / "recap.db"), base_url="http://127.0.0.1:8756") as c:
        c.post("/api/evenements", json={"nom": "Sortie"})
        yield c


@pytest.fixture
def bdd(client, tmp_path):
    """Un accès direct à la base de l'app."""
    c = base.connecter(tmp_path / "recap.db")
    yield c
    c.close()


def png(couleur="red", taille=(60, 40)) -> bytes:
    sortie = io.BytesIO()
    Image.new("RGB", taille, couleur).save(sortie, "PNG")
    return sortie.getvalue()
