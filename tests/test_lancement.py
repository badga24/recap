import importlib.util
import socket

import pytest

from recap.lancement import reserver
from recap.socle.chemins import RACINE


def test_le_port_se_reprend_juste_apres_un_arret():
    prise = reserver(0)
    port = prise.getsockname()[1]
    prise.listen()
    client = socket.create_connection(("127.0.0.1", port))
    recu, _ = prise.accept()
    recu.close()  # le serveur ferme en premier, comme à l'arrêt de l'app
    client.close()
    prise.close()
    reserver(port).close()


def test_un_port_deja_ecoute_reste_refuse():
    prise = reserver(0)
    prise.listen()
    with prise, pytest.raises(OSError):
        reserver(prise.getsockname()[1])


def test_le_script_de_dev_voit_les_changements_du_serveur(tmp_path):
    lu = importlib.util.spec_from_file_location("dev", RACINE / "scripts/dev.py")
    dev = importlib.util.module_from_spec(lu)
    lu.loader.exec_module(dev)
    assert RACINE / "src/recap/entrees/serveur.py" in dev.empreinte()

    code = tmp_path / "src/recap/socle"
    code.mkdir(parents=True)
    avant = dev.empreinte(tmp_path)
    (code / "base.py").write_text("")
    ajoute = dev.empreinte(tmp_path)
    (code / "notes.txt").write_text("")  # le serveur ne le lit pas
    assert avant != ajoute == dev.empreinte(tmp_path)
    (code / "base.py").unlink()
    assert dev.empreinte(tmp_path) == avant
