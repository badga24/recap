"""Les récaps : ce qu'ils couvrent, et l'histoire de chacun."""
import itertools
import json
import sqlite3

from recap.communs import choix_liens, creations, guides, sessions
from recap.communs.contrat import ReponseRefusee
from recap.communs.creations import HISTOIRE, VISUEL
from recap.communs.erreurs import Introuvable
from recap.communs.extraits import photos_reparties
from recap.communs.masque import Masque, montrer, prenoms
from recap.communs.sessions import SUITE, Contexte, SessionRefusee
from recap.communs.signalements import signaler
from recap.domaines.recaps import nouveautes, raconter
from recap.domaines.recaps.calculs import Matiere
from recap.moteurs import Appel
from recap.socle.base import en_une_fois
from recap.socle.langues import FRANCAIS, dire
from recap.socle.langues import lire as lire_langue


def _recap(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    if not (r := c.execute("SELECT * FROM recap WHERE id = ?", (id_,)).fetchone()):
        raise Introuvable("Ce récap n'existe pas.")
    return r


PHOTOS = 4  # sur la couverture d'un récap


def _couverture(evenements: list[int], citees: dict[int, list[dict]], autres: dict[int, list[dict]]) -> list[dict]:
    """D'abord les photos que ses histoires racontent, et une par événement avant d'en prendre une deuxième."""
    siennes = [list({p["id"]: p for p in (*citees.get(e, []), *autres.get(e, []))}.values()) for e in sorted(evenements, key=lambda e: e not in citees)]
    return [p for tour in itertools.zip_longest(*siennes) for p in tour if p][:PHOTOS]


def _citees(c: sqlite3.Connection) -> dict[int, dict[int, list[dict]]]:
    """Récap -> événement -> les photos de ses histoires choisies, celle du groupe d'abord."""
    rendues: dict[int, dict[int, list[dict]]] = {}
    for f in c.execute("""SELECT x.recap_id, f.evenement_id, f.id, substr(f.empreinte, 1, 12) AS marque
                          FROM creation x, json_each(x.contenu, '$.images_citees') i JOIN extrait e ON e.id = CAST(substr(i.value, 2) AS INTEGER) JOIN fichier f ON f.id = e.fichier_id
                          WHERE x.type = ? AND x.partie IS NULL AND x.choisie = 1 ORDER BY x.personne_id IS NOT NULL, x.id, i.key""", (HISTOIRE,)):
        rendues.setdefault(f["recap_id"], {}).setdefault(f["evenement_id"], []).append({"id": f["id"], "marque": f["marque"]})
    return rendues


def _allures(c: sqlite3.Connection) -> dict[int, dict]:
    """La signature que porte le dernier visuel choisi : en changer ne touche pas aux récaps déjà faits."""
    return {v["recap_id"]: {"roles": json.loads(v["roles"]), "reglages": json.loads(v["reglages"])} for v in c.execute(
        """SELECT recap_id, json_extract(contenu, '$.marque.roles') AS roles, json_extract(contenu, '$.marque.reglages') AS reglages
           FROM creation WHERE type = ? AND partie IS NULL AND choisie = 1 ORDER BY id""", (VISUEL,)) if v["roles"] and v["reglages"]}


def lister(c: sqlite3.Connection, evenement_id: int | None = None, personne_id: int | None = None) -> list[dict]:
    """Tous les récaps, ou ceux qui racontent cet événement, ou cette personne. « photos » et « allure » : de quoi composer leur couverture.
    « nouveau » : ce que leurs histoires n'ont pas lu. Avec un événement, seulement ce qui vient de lui."""
    citees, autres, allures = _citees(c), photos_reparties(c, PHOTOS), _allures(c)
    nouveaux = nouveautes.par_histoire(c, evenement=evenement_id)
    racontes: dict[int, list[sqlite3.Row]] = {}
    for e in c.execute("""SELECT x.recap_id, e.id, e.nom FROM recap_evenement x JOIN evenement e ON e.id = x.evenement_id
                          ORDER BY e.debut IS NULL, e.debut, e.id"""):
        racontes.setdefault(e["recap_id"], []).append(e)
    # Les mêmes histoires que dans « ouvrir » : le groupe, les participants, et ceux qui en ont déjà une.
    lus = c.execute(
        """SELECT r.id, r.titre,
                  (SELECT COUNT(*) FROM creation WHERE recap_id = r.id AND type = :h AND partie IS NULL AND choisie = 1) AS histoires_faites,
                  1 + (SELECT COUNT(*) FROM (
                    SELECT p.personne_id FROM participation p JOIN recap_evenement x ON x.evenement_id = p.evenement_id WHERE x.recap_id = r.id
                    UNION SELECT personne_id FROM creation WHERE recap_id = r.id AND partie IS NULL AND personne_id IS NOT NULL)) AS histoires
           FROM recap r WHERE (:e IS NULL OR r.id IN (SELECT recap_id FROM recap_evenement WHERE evenement_id = :e))
             AND (:p IS NULL OR r.id IN (
               SELECT x.recap_id FROM recap_evenement x JOIN participation p ON p.evenement_id = x.evenement_id WHERE p.personne_id = :p
               UNION SELECT recap_id FROM creation WHERE personne_id = :p AND partie IS NULL))
           ORDER BY r.id DESC""", {"e": evenement_id, "p": personne_id, "h": HISTOIRE}).fetchall()
    return [{**dict(r), "evenements": ", ".join(e["nom"] for e in siens), "nb_evenements": len(siens),
             "photos": _couverture([e["id"] for e in siens], citees.get(r["id"], {}), autres), "allure": allures.get(r["id"]),
             "nouveau": nouveautes.compter(set().union(*nouveaux.get(r["id"], {}).values()))}
            for r in lus for siens in [racontes.get(r["id"], [])]]


def ecrire(c: sqlite3.Connection, id_: int | None, titre: str, evenements: list[int], a_taire: list[str] | None = None) -> int:
    with en_une_fois(c):
        if id_ is None:
            id_ = c.execute("INSERT INTO recap(titre) VALUES (?)", (titre,)).lastrowid
        else:
            _recap(c, id_)
            c.execute("UPDATE recap SET titre = ? WHERE id = ?", (titre, id_))
            c.execute("DELETE FROM recap_evenement WHERE recap_id = ?", (id_,))
        if c.execute(f"INSERT INTO recap_evenement SELECT ?, id FROM evenement WHERE id IN ({','.join('?' * len(evenements))})",
                     (id_, *evenements)).rowcount != len(evenements):
            raise Introuvable("Un de ces événements n'existe plus.")
        if a_taire is not None:
            c.execute("DELETE FROM a_taire WHERE recap_id = ?", (id_,))
            c.executemany("INSERT INTO a_taire(recap_id, texte) VALUES (?, ?)", [(id_, x) for x in a_taire])
    return id_


def supprimer(c: sqlite3.Connection, id_: int) -> None:
    _recap(c, id_)
    c.execute("DELETE FROM recap WHERE id = ?", (id_,))


def ouvrir(c: sqlite3.Connection, id_: int, langue: str = FRANCAIS) -> dict:
    """Une ligne par histoire : le groupe, puis chacun, avec ses versions et ce qui manque pour raconter."""
    r = _recap(c, id_)
    evenements = [dict(e) for e in c.execute(
        "SELECT e.id, e.nom FROM evenement e JOIN recap_evenement x ON x.evenement_id = e.id WHERE x.recap_id = ? ORDER BY e.debut, e.id", (id_,))]
    atelier = raconter.Atelier(c, id_)
    a_revoir = {x["id"] for x in c.execute("SELECT id FROM creation_a_revoir WHERE recap_id = ?", (id_,))}
    nouveaux = nouveautes.par_histoire(c, id_).get(id_, {})
    noms = prenoms(c)
    tons = {g["id"]: guides.ton(g, langue)["nom"] for g in c.execute("SELECT id, nom, contenu, fourni FROM guide WHERE type = 'ton'")}
    versions: dict[tuple, list] = {}
    for v in c.execute(
            """SELECT c.id, c.type, c.personne_id, c.version, c.choisie, c.cree_le, s.modele, m.nom AS moteur,
                      json_extract(s.reglages, '$.echecs."' || c.id || '"') AS echec, c.contenu IS NOT NULL OR c.chemin IS NOT NULL AS faite,
                      (SELECT guide_id FROM session WHERE id = IFNULL(c.session_id, json_extract(c.contenu, '$.session'))) AS guide_id
               FROM creation c LEFT JOIN session s ON s.id = c.session_id LEFT JOIN moteur m ON m.id = s.moteur_id
               WHERE c.recap_id = ? AND c.partie IS NULL ORDER BY c.version DESC""", (id_,)):
        versions.setdefault((v["type"], v["personne_id"]), []).append(
            {k: v[k] for k in ("id", "version", "cree_le", "modele", "moteur", "echec")}
            | {"ton": tons.get(v["guide_id"]), "choisie": bool(v["choisie"]), "faite": bool(v["faite"]), "a_revoir": v["id"] in a_revoir})
    # Quelqu'un retiré de l'événement garde les histoires déjà écrites.
    cibles = [None, *sorted({*atelier.participants, *(p for _, p in versions if p is not None)}, key=lambda p: noms.get(p, ""))]
    faits = {p: atelier.quantite(p) for p in cibles}
    return {"id": r["id"], "titre": r["titre"], "evenements": evenements, "a_taire": raconter.a_taire(c, id_), "nouveau": nouveautes.compter(set().union(*nouveaux.values())), "histoires": [
        {"personne_id": p, "nom": "Le groupe" if p is None else noms[p], "matiere": faits[p],
         "assez": faits[p] >= raconter.MATIERE_MIN, "nouveau": nouveautes.compter(nouveaux.get(p, ())), "versions": versions.get((HISTOIRE, p), []),
         "visuels": versions.get((VISUEL, p), [])} for p in cibles]}


def racontable(c: sqlite3.Connection, evenement_id: int) -> bool:
    """Un récap de ce seul événement aurait au moins une histoire à écrire."""
    return raconter.Reserve(c, [evenement_id]).suffit()


# ---- Écrire ----

def raconter_histoires(c: sqlite3.Connection, donnees, id_: int, cibles: list[int | None], moteur_id: int, modele: str | None, guide_id: int,
                       indications: str | None, depuis: int | None = None, a_refaire: list[str] | None = None) -> int:
    """Ouvre une session avec une version vide par histoire. « depuis » : la version à reprendre."""
    _recap(c, id_)
    sessions.moteur_ou_erreur(c, donnees, moteur_id, "raconter", modele)
    guide = c.execute("SELECT * FROM guide WHERE id = ? AND type = 'ton'", (guide_id,)).fetchone()
    if not guide:
        raise Introuvable("Ce ton n'existe plus.")
    atelier, noms, langue = raconter.Atelier(c, id_), prenoms(c), lire_langue(donnees)
    if maigres := [p for p in cibles if atelier.quantite(p) < raconter.MATIERE_MIN]:
        qui = ", ".join("le groupe" if p is None else noms.get(p, "?") for p in maigres)
        raise SessionRefusee(f"Pas assez de matière pour {qui}. Ajoute une anecdote, puis réessaie.")
    if depuis is not None:
        avant = creations.lire(c, depuis, HISTOIRE)
        contenu = json.loads(avant["contenu"] or '{"scenes": []}')
        connues = {s["id"] for s in contenu["scenes"]}
        if avant["recap_id"] != id_ or cibles != [avant["personne_id"]] or not set(a_refaire or []) <= connues:
            raise SessionRefusee("Cette version ne peut pas être refaite ainsi.")
        if a_refaire:  # quelques scènes à refaire gardent la langue des autres
            langue = contenu.get("langue", FRANCAIS)
    with en_une_fois(c):
        if c.execute("""SELECT 1 FROM creation x JOIN session s ON s.id = x.session_id WHERE x.recap_id = ? AND x.type = ?
                        AND s.etat IN ('en_cours', 'pause') AND x.contenu IS NULL""", (id_, HISTOIRE)).fetchone():
            raise SessionRefusee("Des histoires de ce récap sont déjà en cours d'écriture.")
        c.execute("DELETE FROM creation WHERE recap_id = ? AND type = ? AND contenu IS NULL", (id_, HISTOIRE))  # les échecs d'avant
        s = sessions.ouvrir(c, "raconter", moteur_id, modele, guide_id=guide_id, guide_texte=guides.ton(guide, langue)["contenu"], indications=indications,
                            reglages=creations.ouvrir_file({"recap": id_, "depuis": depuis, "a_refaire": a_refaire, "langue": langue}))
        for p in dict.fromkeys(cibles):
            creations.nouvelle(c, id_, HISTOIRE, p, s)
    return s


def dossier_pour(c: sqlite3.Connection, session: sqlite3.Row, creation: sqlite3.Row) -> tuple[raconter.Atelier, raconter.Dossier]:
    reglages = json.loads(session["reglages"])
    avant = json.loads(creations.lire(c, reglages["depuis"], HISTOIRE)["contenu"]) if reglages.get("depuis") else None
    atelier = raconter.Atelier(c, creation["recap_id"])
    dossier = atelier.dossier(creation, session["guide_texte"], session["indications"], avant, reglages.get("a_refaire"))
    dossier.langue = reglages.get("langue", FRANCAIS)
    if reglages.get("a_refaire"):  # les autres scènes n'ont rien lu de plus
        dossier.lu = nouveautes.lecture(c, reglages["depuis"])
    return atelier, dossier


def _pas_raconter(x: Contexte) -> str:
    creation = creations.prendre(x.c, x.session["id"])
    if isinstance(creation, str):
        return creation
    try:
        atelier, dossier = dossier_pour(x.c, x.session, creation)
        for tour in range(raconter.TOURS_DE_CALCUL + 1):
            encore = tour < raconter.TOURS_DE_CALCUL

            def recevoir(reponse: dict) -> dict | list:
                demandes = reponse.get("croiser") if isinstance(reponse, dict) else None
                if demandes and not reponse.get("scenes"):
                    if encore and isinstance(demandes, list):
                        return demandes
                    raise ReponseRefusee("Plus aucun calcul n'est possible. Écris l'histoire avec les constats fournis.")
                return atelier.verifier(dossier, reponse)
            rendu = x.demander(Appel(raconter.consignes(dossier.langue, outil=False), dossier.demande, raconter.SCHEMA), recevoir)
            if isinstance(rendu, dict):
                raconter.enregistrer(x.c, creation["id"], rendu, dossier.histoires)
                return SUITE
            _, refus = atelier.croiser(dossier, rendu)
            dossier.demande["calculs_impossibles"] = refus
    except ReponseRefusee as e:
        creations.noter(x.c, creation, "echecs", "Le modèle n'a pas respecté le format : " + " ".join(e.raisons)[:500])
    except BaseException:
        creations.reposer(x.c, creation)
        raise
    return SUITE


sessions.PAS["raconter"] = _pas_raconter


# ---- Relire et corriger ----

def lire_histoire(c: sqlite3.Connection, creation_id: int, langue: str = FRANCAIS) -> dict:
    """Prête à relire : les prénoms remis, les sources en clair et ce qui mérite un coup d'œil."""
    v = creations.lire(c, creation_id, HISTOIRE)
    if not v["contenu"]:
        raise Introuvable("Cette histoire n'est pas encore écrite.")
    contenu, noms = json.loads(v["contenu"]), prenoms(c)
    eviter = raconter.a_taire(c, v["recap_id"])
    groupe = c.execute("""SELECT COUNT(DISTINCT p.personne_id) FROM participation p JOIN recap_evenement x ON x.evenement_id = p.evenement_id
                          WHERE x.recap_id = ?""", (v["recap_id"],)).fetchone()[0]
    libelles = choix_liens.libelles(c, langue)
    existe = {f"e{e['id']}" for e in c.execute("SELECT id FROM extrait")}
    ev = {f"ev{e['id']}": e["nom"] for e in c.execute("SELECT id, nom FROM evenement")}
    return {"id": v["id"], "recap_id": v["recap_id"], "personne_id": v["personne_id"], "version": v["version"], "choisie": bool(v["choisie"]),
            "titre": montrer(contenu["titre"], noms), "scenes": [
                {"id": s["id"], "role": s["role"], "texte": montrer(s["texte"], noms),
                 "images": [int(i[1:]) for i in s["images"] if i in existe],
                 "sources": [montrer(en_clair(contenu["sources"][x], libelles, ev, langue), noms) for x in s["sources"] if x in contenu["sources"]],
                 "signalements": [montrer(r, noms) for r in signaler(contenu, s, v["personne_id"], eviter, groupe)]} for s in contenu["scenes"]]}


def modifier_histoire(c: sqlite3.Connection, creation_id: int, titre: str, textes: dict[str, str], images: dict[str, list[int]]) -> int:
    """Une nouvelle version, faite à la main et choisie aussitôt. Une scène absente de « textes » est retirée."""
    v = creations.lire(c, creation_id, HISTOIRE)
    contenu = json.loads(v["contenu"] or "null")
    if not contenu:
        raise Introuvable("Cette histoire n'est pas encore écrite.")
    evenements = [e["evenement_id"] for e in c.execute("SELECT evenement_id FROM recap_evenement WHERE recap_id = ?", (v["recap_id"],))]
    masque = Masque(c, Matiere(c, evenements).participants)
    scenes = []
    for s in contenu["scenes"]:
        if s["id"] in textes:
            vues = [f"e{i}" for i in images[s["id"]]] if s["id"] in images else s["images"]
            scenes.append({**s, "id": f"s{len(scenes) + 1}", "texte": masque.cacher(textes[s["id"]]), "images": vues})
    if not scenes:
        raise SessionRefusee("Il faut garder au moins une scène.")
    contenu |= {"titre": masque.cacher(titre), "session": v["session_id"] or contenu.get("session"),  # celle qui l'a écrite : elle dit son ton
                "lu": nouveautes.lecture(c, creation_id), "scenes": scenes,
                "images_citees": list(dict.fromkeys(i for s in scenes for i in s["images"]))}
    with en_une_fois(c):
        id_ = creations.nouvelle(c, v["recap_id"], HISTOIRE, v["personne_id"])
        liens = {li["lien_id"]: li["cle"] for li in c.execute("SELECT lien_id, cle FROM creation_lien WHERE creation_id = ?", (creation_id,))}
        sources = [s["source_id"] for s in c.execute("SELECT source_id FROM creation_source WHERE creation_id = ?", (creation_id,))]
        creations.terminer(c, id_, contenu, liens, sources)
    creations.garder(c, id_)
    return id_


def en_clair(source: dict, libelles: dict[str, str], evenements: dict[str, str], langue: str) -> str:
    """Un constat tel que le lirait quelqu'un : « Karim sourit : 6 moments sur 6 à côté de Léa, 4 sur 14 sinon »."""
    if "lien" not in source:
        return dire("« {} »", langue, source["texte"])
    phrase = f"{{{source['personne']}}} " if source.get("personne") else ""
    phrase += libelles.get(source["lien"], source["lien"]) + (f" {{{source['autre']}}}" if source.get("autre") else "")
    phrase += dire(" : {}", langue, source["texte"]) if source.get("texte") else ""
    dans, hors, contexte = source.get("dans"), source.get("hors"), source.get("contexte") or {}
    if dans:
        phrase += dire(" · {} moments sur {}" if dans["oui"] > 1 else " · {} moment sur {}", langue, dans["oui"], dans["total"])
        phrase += _contexte_en_clair(contexte, libelles, evenements, langue)
        if hors:
            phrase += dire(", {} sur {} chez les autres" if contexte.get("groupe") else ", {} sur {} sinon", langue, hors["oui"], hors["total"])
    return phrase


def _contexte_en_clair(x: dict, libelles: dict[str, str], evenements: dict[str, str], langue: str) -> str:
    if x.get("periode"):
        return dire(" à la fin" if x["periode"] == "fin" else " au début", langue)
    if x.get("evenement"):
        return dire(" pendant « {} »", langue, evenements.get(x["evenement"], "?"))
    if x.get("lien"):
        avec = f" {{{x['autre']}}}" if x.get("autre") else dire(" : {}", langue, x["texte"]) if x.get("texte") else ""
        return dire(" quand : {}{}", langue, libelles.get(x["lien"], x["lien"]), avec)
    return ""
