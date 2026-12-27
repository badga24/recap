"""L'accès depuis un autre appareil du même wifi : qui entre, ce qu'il peut faire, et quand ça s'arrête."""
import http.client
import re

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from recap.entrees import wifi as module
from recap.entrees.porte_wifi import COOKIE, Porte
from recap.entrees.routes.commun import seulement_ici
from recap.socle import systeme

HOTE = "192.168.1.20:8758"
IPHONE = {"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)"}


@pytest.fixture
def wifi(client, monkeypatch):
    """Ouvert pour de vrai, mais sur l'adresse interne de l'ordinateur."""
    monkeypatch.setattr(systeme, "adresses_locales", lambda: ["127.0.0.1"])
    monkeypatch.setattr(module, "PORT", 0)
    assert client.post("/api/wifi").json()["ouvert"]
    yield client.app.state.wifi
    client.app.state.wifi.fermer()


@pytest.fixture
def telephone(client, wifi):
    """Un appareil devant la porte, sans accès."""
    return TestClient(Porte(client.app, wifi, HOTE, client.app.state.donnees), base_url=f"http://{HOTE}", headers=IPHONE, follow_redirects=False)


def entrer(client, telephone, **reste):
    return telephone.post("/entrer", content=client.get("/api/wifi").json()["code"], **reste)


def test_ferme_par_defaut(client):
    assert client.get("/api/wifi").json() == {"ouvert": False, "adresse": None, "code": None, "qr": None, "appareils": []}
    assert client.app.state.wifi.entrer("", "") is None  # aucun code, même vide


def test_sans_reseau(client, monkeypatch):
    monkeypatch.setattr(systeme, "adresses_locales", list)
    r = client.post("/api/wifi")
    assert r.status_code == 409 and "aucun réseau local" in r.json()["detail"]


def test_sans_acces_on_ne_voit_que_la_page_du_code(client, telephone):
    assert telephone.get("/").headers["location"] == "/entrer"
    page = telephone.get("/entrer")
    assert page.status_code == 200 and "Scanne le QR code" in page.text and "%" not in re.sub(r"\d+%", "", page.text)
    code = client.get("/api/wifi").json()["code"]
    assert code not in page.text
    for methode, chemin in (("GET", "/api/evenements"), ("GET", "/api/etat"), ("GET", "/index.html"), ("GET", "/api/wifi"), ("DELETE", "/api/evenements/1"),
                            ("POST", "/api/quitter"), ("POST", "/mcp/x"), ("POST", "/"), ("GET", "//api/evenements"), ("GET", "/entrer/../api/evenements")):
        assert telephone.request(methode, chemin).status_code in (401, 403), chemin
    telephone.cookies.set(COOKIE, "faux")
    assert telephone.get("/api/evenements").status_code == 401


def test_un_code_ouvre_l_app_une_seule_fois(client, telephone):
    code = client.get("/api/wifi").json()["code"]
    r = telephone.post("/entrer", content=code.lower().replace("-", " "))  # recopié à la main
    assert r.status_code == 204
    assert {"httponly", "samesite=strict"} <= {x.strip().lower() for x in r.headers["set-cookie"].split(";")}
    assert [e["nom"] for e in telephone.get("/api/evenements").json()] == ["Sortie"]
    assert telephone.get("/api/etat").json()["a_distance"] is True and client.get("/api/etat").json()["a_distance"] is False
    apres = client.get("/api/wifi").json()
    assert [a["nom"] for a in apres["appareils"]] == ["iPhone"] and apres["code"] != code
    telephone.cookies.clear()
    assert telephone.post("/entrer", content=code).status_code == 403


def test_l_app_est_la_meme_des_deux_cotes(client, telephone):
    entrer(client, telephone)
    assert telephone.post("/api/evenements", json={"nom": "Depuis le téléphone"}, headers={"Origin": f"http://{HOTE}"}).status_code == 201
    assert "Depuis le téléphone" in {e["nom"] for e in client.get("/api/evenements").json()}


def test_ce_qui_reste_sur_l_ordinateur(client, telephone):
    """La liste entière : une route sensible oubliée, ou retirée d'ici par erreur, se voit."""
    def routes(liste):
        for r in liste:
            if isinstance(r, APIRoute):
                yield r
            elif interne := getattr(r, "original_router", None):
                yield from routes(interne.routes)
    reservees = {(m, r.path) for r in routes(client.app.routes) if any(d.call is seulement_ici for d in r.dependant.dependencies) for m in r.methods}
    assert reservees == {
        ("POST", "/api/quitter"), ("POST", "/mcp/{jeton}"), ("GET", "/mcp/{jeton}"),
        ("POST", "/api/connexions"), ("DELETE", "/api/connexions/{id_}"),
        ("PUT", "/api/exterieur/adresse"), ("POST", "/api/exterieur"), ("DELETE", "/api/exterieur"),
        ("POST", "/api/moteurs"), ("DELETE", "/api/moteurs/{id_}"), ("POST", "/api/moteurs/{id_}/modeles"), ("DELETE", "/api/moteurs/{id_}/modeles"),
        ("GET", "/api/modeles-proposes"),
        ("GET", "/api/wifi"), ("POST", "/api/wifi"), ("DELETE", "/api/wifi"), ("DELETE", "/api/wifi/appareils/{id_}")}
    entrer(client, telephone)
    for methode, chemin in reservees:
        r = telephone.request(methode, chemin.replace("{id_}", "1").replace("{jeton}", "x"))
        assert r.status_code == 403 and "sur l'ordinateur" in r.json()["detail"], chemin


def test_un_autre_site_ne_passe_pas(client, telephone):
    code = client.get("/api/wifi").json()["code"]
    assert telephone.post("/entrer", content=code, headers={"Origin": "http://exemple.fr"}).status_code == 403
    assert telephone.get("/entrer", headers={"Host": "exemple.fr:8758"}).status_code == 403  # un nom qui mènerait ici
    assert entrer(client, telephone).status_code == 204
    assert telephone.get("/api/evenements", headers={"Host": "127.0.0.1:8758"}).status_code == 403
    assert telephone.post("/api/evenements", json={"nom": "x"}, headers={"Origin": "http://exemple.fr"}).status_code == 403
    assert client.get("/api/evenements", headers={"Host": HOTE}).status_code == 403  # le serveur local ne s'est pas ouvert pour autant


def test_deviner_change_le_code(client, telephone):
    code = client.get("/api/wifi").json()["code"]
    assert {telephone.post("/entrer", content="AAAA-AAAA").status_code for _ in range(module._ESSAIS)} == {403}
    assert client.get("/api/wifi").json()["code"] != code
    assert telephone.post("/entrer", content=code).status_code == 403
    assert telephone.post("/entrer", content="A" * 5000).status_code == 413


def test_un_code_vieillit(client, telephone, wifi):
    code = client.get("/api/wifi").json()["code"]
    wifi._expire = 0.0
    assert telephone.post("/entrer", content=code).status_code == 403
    assert client.get("/api/wifi").json()["code"] != code


def test_couper_un_appareil(client, telephone):
    entrer(client, telephone)
    entrer(client, telephone)  # le même, qui scanne de nouveau, ne compte qu'une fois
    un, = client.get("/api/wifi").json()["appareils"]
    assert client.delete(f"/api/wifi/appareils/{un['id']}").status_code == 204
    assert telephone.get("/api/evenements").status_code == 401 and client.get("/api/wifi").json()["appareils"] == []


def demander(port, chemin, methode="GET", corps=None, **entetes):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        c.request(methode, chemin, corps, entetes)
        r = c.getresponse()
        return r.status, r.headers, r.read()
    finally:
        c.close()


def test_le_vrai_serveur_s_ouvre_et_se_ferme(client, wifi):
    etat, port = client.get("/api/wifi").json(), wifi.port
    assert etat["adresse"] == f"http://127.0.0.1:{port}" and etat["qr"].startswith("<svg")
    assert demander(port, "/api/evenements")[0] == 401
    statut, entetes, _ = demander(port, "/entrer", "POST", etat["code"])
    cookie = entetes["Set-Cookie"].split(";")[0]
    assert statut == 204 and b"Sortie" in demander(port, "/api/evenements", Cookie=cookie)[2]

    assert client.delete("/api/wifi").status_code == 204 and not client.get("/api/wifi").json()["ouvert"]
    with pytest.raises(OSError):
        demander(port, "/entrer")
    client.post("/api/wifi")
    assert demander(wifi.port, "/api/evenements", Cookie=cookie)[0] == 401  # rouvert : il faut scanner de nouveau


def test_changer_de_reseau_ferme_l_acces(client, wifi, monkeypatch):
    port = wifi.port
    monkeypatch.setattr(systeme, "adresses_locales", lambda: ["10.0.0.7"])
    assert client.get("/api/wifi").json()["ouvert"] is False
    with pytest.raises(OSError):
        demander(port, "/entrer")


def test_les_messages_suivent_la_langue(client, telephone):
    client.put("/api/langue", json={"langue": "en"})
    page = telephone.get("/entrer").text
    assert '<html lang="en">' in page and "Scan the QR code" in page
    assert "no longer has access" in telephone.get("/api/evenements").json()["detail"]


def test_les_adresses_de_la_maison(monkeypatch):
    carte = lambda ip: [type("A", (), {"family": systeme.socket.AF_INET, "address": ip})]
    cartes = {"lo": "127.0.0.1", "wlan0": "192.168.1.20", "docker0": "172.17.0.1", "br-12ab": "172.18.0.1", "tun0": "10.8.0.2",
              "eth0": "169.254.3.4", "eth1": "192.168.1.30", "Wi-Fi": "10.0.0.4", "vEthernet (WSL)": "172.25.0.1", "ppp0": "81.2.3.4"}
    monkeypatch.setattr(systeme.psutil, "net_if_addrs", lambda: {n: carte(ip) for n, ip in cartes.items()})
    monkeypatch.setattr(systeme.psutil, "net_if_stats", lambda: {n: type("E", (), {"isup": n != "eth1"}) for n in cartes})
    assert sorted(systeme.adresses_locales()) == ["10.0.0.4", "192.168.1.20"]
