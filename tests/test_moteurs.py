import json
import subprocess

import httpx2
import keyring
import pytest
from keyring.backend import KeyringBackend

from recap.moteurs import api, commande, local
from recap.moteurs.commun import Appel, ErreurMoteur, lire_json
from recap.socle import systeme

APPEL = Appel("Consignes", {"tache": 1}, {"type": "object"}, (b"\xff\xd8image",))


class Trousseau(KeyringBackend):
    priority = 1

    def __init__(self):
        self.cles = {}

    def get_password(self, s, u):
        return self.cles.get(u)

    def set_password(self, s, u, p):
        self.cles[u] = p

    def delete_password(self, s, u):
        self.cles.pop(u, None)


@pytest.fixture(autouse=True)
def trousseau():
    avant = keyring.get_keyring()
    keyring.set_keyring(Trousseau())
    yield keyring.get_keyring()
    keyring.set_keyring(avant)


@pytest.fixture
def programme(monkeypatch):
    """Remplace le lancement d'un programme, et garde ce qui lui a été passé."""
    vu = {}
    monkeypatch.setattr(systeme, "trouver", lambda p: f"/bin/{p}")

    def simuler(sortie="", code=0, fichier=None):
        def run(commande, input, cwd, **_):
            vu.update(commande=commande, entree=input)
            if fichier is not None:
                (__import__("pathlib").Path(cwd) / "reponse.json").write_text(fichier)
            return subprocess.CompletedProcess(commande, code, sortie, "panne")
        monkeypatch.setattr(commande.subprocess, "run", run)
        return vu
    return simuler


def test_claude_code_sans_outil(programme):
    vu = programme('{"type":"system"}\n{"type":"result","structured_output":{"ok":1},"modelUsage":{"claude-x":{}}}\n')
    assert commande.ClaudeCode("opus").repondre(APPEL) == ({"ok": 1}, "claude-x")
    options = vu["commande"]
    assert options[options.index("--tools") + 1] == "" and "--strict-mcp-config" in options and "--restricted" in options
    contenu = json.loads(vu["entree"])["message"]["content"]
    assert [c["type"] for c in contenu] == ["image", "text"]


@pytest.mark.parametrize("sortie", ["", '{"type":"result","is_error":true,"result":"Limite atteinte"}'])
def test_claude_code_en_panne(programme, sortie):
    programme(sortie)
    with pytest.raises(ErreurMoteur):
        commande.ClaudeCode(None).repondre(APPEL)


def test_codex_sans_acces_aux_fichiers(programme):
    vu = programme(fichier='{"ok": 2}')
    assert commande.Codex(None).repondre(APPEL) == ({"ok": 2}, None)
    assert "shell_tool" in vu["commande"] and "read-only" in vu["commande"]
    programme(code=1)
    with pytest.raises(ErreurMoteur, match="panne"):
        commande.Codex(None).repondre(APPEL)


def test_service_comme_openai():
    recus = []

    def repondre(requete):
        recus.append(requete)
        return httpx2.Response(200, json={"model": "exact", "choices": [{"message": {"content": '```json\n{"ok": 3}\n```'}}]})
    m = api.CommeOpenAI("https://exemple.fr/v1", "secret", "m", transport=httpx2.MockTransport(repondre))
    assert m.repondre(APPEL) == ({"ok": 3}, "exact")
    assert str(recus[0].url) == "https://exemple.fr/v1/chat/completions" and recus[0].headers["authorization"] == "Bearer secret"
    for code, mot in [(401, "clé"), (429, "Limite"), (500, "500")]:
        m = api.CommeOpenAI("https://exemple.fr/v1", "x", "m", transport=httpx2.MockTransport(lambda r, code=code: httpx2.Response(code, text="non")))
        with pytest.raises(ErreurMoteur, match=mot):
            m.repondre(APPEL)


def test_claude_par_api():
    corps = {}

    def repondre(requete):
        corps.update(json.loads(requete.content))
        return httpx2.Response(200, json={"id": "m", "type": "message", "role": "assistant", "model": "claude-opus-5-6", "stop_sequence": None,
                                          "content": [{"type": "text", "text": '{"ok": 4}'}], "stop_reason": corps.pop("_fin", "end_turn"),
                                          "usage": {"input_tokens": 1, "output_tokens": 1}})
    m = api.Claude("cle", "claude-opus-5-6", http_client=httpx2.Client(transport=httpx2.MockTransport(repondre)))
    assert m.repondre(APPEL) == ({"ok": 4}, "claude-opus-5-6")
    assert corps["output_config"]["format"]["type"] == "json_schema" and corps["fallbacks"] == "default"


def test_json_entoure_ou_absent():
    assert lire_json('Voici : {"a": 1}') == {"a": 1}
    with pytest.raises(ErreurMoteur):
        lire_json("désolé")


def service(**reste):
    return {"nom": "Mistral", "protocole": "openai", "adresse": "https://api.exemple.fr/v1", "modele": "grand", "cle": "secret", **reste}


def test_ajouter_puis_retirer_un_service(client, bdd, trousseau):
    id_ = client.post("/api/moteurs", json=service()).json()["id"]
    [m] = [m for m in client.get("/api/moteurs").json() if m["id"] == id_]
    assert (m["pret"], m["en_ligne"], m["modele"]) == (True, True, "grand") and "raconter" in m["travaux"]
    assert "secret" not in str([tuple(x) for x in bdd.execute("SELECT * FROM moteur")]) and trousseau.cles == {f"moteur-{id_}": "secret"}
    assert client.post("/api/moteurs", json=service()).status_code == 409
    assert client.delete(f"/api/moteurs/{id_}").status_code == 204 and trousseau.cles == {}
    assert client.post("/api/moteurs", json=service(images=False)).status_code == 201  # le nom est de nouveau libre
    assert "scene" not in client.get("/api/moteurs").json()[-1]["travaux"]
    assert client.delete("/api/moteurs/1").status_code == 409


@pytest.mark.parametrize("adresse, statut", [("http://exemple.fr/v1", 409), ("exemple.fr", 409), ("http://localhost:11434/v1", 201)])
def test_adresse_d_un_service(client, adresse, statut):
    assert client.post("/api/moteurs", json=service(adresse=adresse, cle=None)).status_code == statut


@pytest.mark.parametrize("modele, en_ligne", [
    ("gpt-oss:120b-cloud", True), ("glm-4.6:cloud", True), ("gpt-oss:20b", False), ("cloud-mini:7b", False)])
def test_un_modele_cloud_d_ollama_est_en_ligne(client, modele, en_ligne):
    """Il se demande sur cet ordinateur, mais la matière part : l'app doit le dire, et ne pas le choisir d'elle-même."""
    client.post("/api/moteurs", json=service(adresse="http://localhost:11434/v1", modele=modele, cle=None))
    m = client.get("/api/moteurs").json()[-1]
    assert (m["pret"], m["en_ligne"]) == (True, en_ligne)


def test_installer_verifie_l_empreinte(tmp_path, monkeypatch):
    poids = local.Poids("x.onnx", "https://exemple.fr/x", "0" * 64, 3)
    monkeypatch.setitem(local.MODELES, "visages", ("", [poids]))

    class Flux:
        def __enter__(self): return self
        def __exit__(self, *_): return False
        def raise_for_status(self): pass
        def iter_bytes(self, _): yield b"abc"
    monkeypatch.setattr(local.httpx2, "stream", lambda *a, **k: Flux())
    with pytest.raises(ErreurMoteur, match="pas celui attendu"):
        local.installer(tmp_path, "visages")
    assert not local.installe(tmp_path, "visages") and not list((tmp_path / "modeles").iterdir())


# ---- Ce que les modèles locaux disent, ou taisent ----

def mouvements(**valeurs):
    noms = ["jawOpen", "mouthPucker", "cheekPuff", *(f"{n}{c}" for n in (
        "mouthSmile", "noseSneer", "eyeBlink", "eyeLookIn", "eyeLookOut", "eyeLookUp") for c in ("Left", "Right"))]
    return dict.fromkeys(noms, 0.0) | valeurs


@pytest.mark.parametrize("m, lacet, attendu", [
    ({}, 0, {"a_le_visage_neutre", "a_les_yeux_ouverts", "regarde_l_objectif"}),
    ({"mouthSmileLeft": 0.8, "mouthSmileRight": 0.7}, 0, {"sourit", "a_les_yeux_ouverts", "regarde_l_objectif"}),
    ({"mouthSmileLeft": 0.8, "mouthSmileRight": 0.7, "jawOpen": 0.5}, 40, {"rit", "a_les_yeux_ouverts", "regarde_ailleurs"}),
    ({"eyeBlinkLeft": 0.8, "eyeBlinkRight": 0.8}, 0, {"a_le_visage_neutre", "a_les_yeux_fermes"}),
    ({"mouthSmileLeft": 0.25, "mouthSmileRight": 0.25, "eyeBlinkLeft": 0.5}, 20, set())])  # dans le doute, rien
def test_expressions(m, lacet, attendu):
    assert set(local.Expressions.lire(mouvements(**m), lacet)) == attendu


def test_postures():
    corps = [(0.0, 0.0, 0.0)] * 33

    def avec(**points):
        p = list(corps)
        for n, xy in points.items():
            p[int(n[1:])] = (*xy, 0.9)
        return local.Postures.lire(p)
    assert avec(p24=(0, 0), p26=(0, 10), p28=(0, 20)) == ["est_debout"]
    assert avec(p24=(0, 0), p26=(10, 1), p28=(10, 11)) == ["est_assis"]
    assert avec(p0=(0, 0), p15=(-5, -5), p16=(5, -5)) == ["leve_les_bras"]
    assert avec(p24=(0, 0), p26=(0, 10)) == []


def test_positions():
    cadres = {"v1": (0.1, 0.3, 0.1, 0.2), "v2": (0.3, 0.3, 0.1, 0.2), "v3": (0.9, 0.3, 0.1, 0.2), "v4": (0.6, 0.1, 0.02, 0.05)}
    im = type("Im", (), {"width": 300, "height": 200})
    liens = {(li["lien"], li["personne"], li.get("autre")) for li in local.Positions()._relever(im, cadres)}
    assert ("est_a_cote_de", "v1", "v2") in liens and ("est_coupe_par_le_cadre", "v3", None) in liens
    assert ("est_a_l_arriere_plan", "v4", None) in liens and not any(li[0] == "est_a_cote_de" and "v4" in li for li in liens)
