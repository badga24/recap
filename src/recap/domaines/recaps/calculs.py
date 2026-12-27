"""Des liens aux constats : des phrases chiffrées, vraies, prêtes à être racontées. Règles : conception/calculs.md."""
import math
import sqlite3
from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field, replace
from datetime import datetime, timedelta
from typing import NamedTuple

from recap.communs import choix_liens

PAUSE = timedelta(minutes=2)
DUREE_MAX = timedelta(minutes=5)
TRANCHE_VIDEO_MS = 5 * 60 * 1000

MOMENTS_MIN = 3
ECART_MIN = 0.30
HASARD_MAX = 0.05
HASARD_SOLIDE = 0.01
HABITUDE_TOTAL, HABITUDE_TAUX = 5, 0.60
EXCEPTION_TOTAL = 8
PAR_TYPE, PAR_PERSONNE = 3, 12
DEMANDES_MAX = 20

CACHE = "a_le_visage_cache"
A_COTE = "est_a_cote_de"
# Vrai de presque tout le monde : ni une habitude, ni une exception.
_BANALS = {"a_les_yeux_ouverts", "est_debout", "est_au_centre", "est_sur_le_cote", "est_a_l_arriere_plan",
           "regarde_l_objectif", "pose_pour_la_photo", "est_pris_sur_le_vif", "est_coupe_par_le_cadre", "est_flou", A_COTE}
# L'un entraîne l'autre : les rapprocher n'apprend rien.
_EVIDENCES = {frozenset(p) for p in [
    ("pose_pour_la_photo", "regarde_l_objectif"), ("est_pris_sur_le_vif", "regarde_ailleurs"), ("rit", "rit_avec"),
    ("parle", "parle_avec"), ("boit", "trinque_avec"), ("boit", "tient"), ("mange", "tient"), ("cuisine", "tient"),
    ("utilise_son_telephone", "tient"), ("prend_des_notes", "tient"), ("porte_du_materiel", "tient"),
    ("regarde_quelqu_un", "parle_avec"), ("tient_par_l_epaule", A_COTE), ("parle_avec", A_COTE),
    ("rit_avec", A_COTE), ("trinque_avec", A_COTE), ("a_les_yeux_fermes", "regarde_l_objectif")]}


class Cle(NamedTuple):
    """Un lien, avec sa précision quand elle compte."""
    type: str
    autre: int | None = None
    texte: str | None = None


@dataclass
class Suivi:
    """Pour un lien et une personne : les moments où on pouvait savoir, et ceux où il est là."""
    total: set[int] = field(default_factory=set)
    oui: set[int] = field(default_factory=set)


@dataclass(frozen=True)
class Constat:
    type: str
    personne: int | None
    lien: str
    contexte: dict | None = None
    dans: tuple[int, int] | None = None  # oui, total
    hors: tuple[int, int] | None = None
    photos: tuple[int, int] | None = None
    hasard: float | None = None
    autre: int | None = None  # précisions du lien lui-même
    texte: str | None = None
    liens: tuple[int, ...] = ()  # les preuves : elles restent dans l'app
    extraits: tuple[int, ...] = ()
    id: str = ""

    @property
    def force(self) -> str:
        if self.hasard is None:
            return "exact"
        return "solide" if self.hasard <= HASARD_SOLIDE else "probable" if self.hasard <= HASARD_MAX else "indice"

    @property
    def ecart(self) -> float:
        return _taux(self.dans) - _taux(self.hors) if self.dans and self.hors else 0.0

    def en_json(self) -> dict:
        """Ce que voit un modèle : les personnes sont des variables."""
        r = {"id": self.id, "type": self.type}
        if self.personne is not None:
            r["personne"] = f"p{self.personne}"
        r["lien"] = self.lien
        if self.autre is not None:
            r["autre"] = f"p{self.autre}"
        if self.texte is not None:
            r["texte"] = self.texte
        if self.contexte is not None:
            r["contexte"] = self.contexte
        for nom in ("dans", "hors", "photos"):
            if compte := getattr(self, nom):
                r[nom] = {"oui": compte[0], "total": compte[1]}
        if self.hasard is not None:
            r["hasard"] = float(f"{self.hasard:.2g}")
        return {**r, "force": self.force}


class DemandeRefusee(Exception):
    """Le message est rendu au modèle qui demande un calcul."""


def _taux(compte: tuple[int, int]) -> float:
    return compte[0] / compte[1] if compte[1] else 0.0


def fisher(a: int, b: int, c: int, d: int) -> float:
    """La probabilité d'un écart au moins aussi fort si le contexte ne jouait aucun rôle, dans le sens de l'écart."""
    dans, oui, n = a + b, a + c, a + b + c + d
    if not dans or dans == n:
        return 1.0
    hausse = a * (c + d) >= c * (a + b)
    cas = range(a, min(dans, oui) + 1) if hausse else range(max(0, dans + oui - n), a + 1)
    return min(1.0, sum(math.comb(oui, x) * math.comb(n - oui, dans - x) for x in cas) / math.comb(n, dans))


# ---- Moments ----

@dataclass(frozen=True)
class Moment:
    evenement: int
    date: str | None
    extraits: dict[int, int]  # extrait -> fichier


def regrouper(images: Iterable[sqlite3.Row]) -> list[Moment]:
    """Dix photos prises en une minute montrent une seule scène."""
    moments: list[Moment] = []
    videos: dict[tuple[int, int], Moment] = {}
    par_evenement: dict[int, list] = defaultdict(list)
    for i in images:
        if i["debut_ms"] is not None:
            cle = i["fichier_id"], i["debut_ms"] // TRANCHE_VIDEO_MS
            if cle not in videos:
                videos[cle] = Moment(i["evenement_id"], i["pris_le"], {})
                moments.append(videos[cle])
            videos[cle].extraits[i["id"]] = i["fichier_id"]
        elif i["pris_le"] is None:
            moments.append(Moment(i["evenement_id"], None, {i["id"]: i["fichier_id"]}))
        else:
            par_evenement[i["evenement_id"]].append(i)
    for photos in par_evenement.values():
        debut = precedente = None
        for i in sorted(photos, key=lambda i: i["pris_le"]):
            quand = datetime.fromisoformat(i["pris_le"])
            if debut is None or quand - precedente > PAUSE or quand - debut > DUREE_MAX:
                debut = quand
                moments.append(Moment(i["evenement_id"], i["pris_le"], {}))
            moments[-1].extraits[i["id"]] = i["fichier_id"]
            precedente = quand
    return moments


# ---- Lecture de la base ----

class Matiere:
    """Tout ce que les liens d'un récap permettent de compter."""

    def __init__(self, c: sqlite3.Connection, evenements: Iterable[int]):
        self.evenements = sorted(set(evenements))
        marques = ",".join("?" * len(self.evenements))
        images = c.execute(
            f"""SELECT e.id, e.fichier_id, e.debut_ms, f.evenement_id, f.pris_le FROM extrait e
                JOIN fichier f ON f.id = e.fichier_id WHERE e.type = 'image' AND f.evenement_id IN ({marques})
                ORDER BY e.id""", self.evenements).fetchall()
        self.moments = regrouper(images)
        self.fichier = {i["id"]: i["fichier_id"] for i in images}
        self._moment = {x: n for n, m in enumerate(self.moments) for x in m.extraits}
        self.types = {t["id"]: t for t in c.execute("SELECT * FROM type_lien")}
        self.ecartes, self._absents = choix_liens.ecartes(c), choix_liens.absents(c)
        self.participants = [p["personne_id"] for p in c.execute(
            f"SELECT DISTINCT personne_id FROM participation WHERE evenement_id IN ({marques}) ORDER BY 1", self.evenements)]
        self._lire_presences(c)
        self._lire_liens(c)
        self._lire_textes(c)

    def _lire_presences(self, c: sqlite3.Connection) -> None:
        self.vu: dict[int, dict[int, set[int]]] = defaultdict(lambda: defaultdict(set))  # personne -> moment -> extraits
        for a in c.execute("""SELECT a.extrait_id, COALESCE(a.personne_id, g.personne_id) AS personne_id FROM apparition a
                              LEFT JOIN grappe g ON g.id = a.grappe_id LEFT JOIN session s ON s.id = a.session_id
                              WHERE IFNULL(s.ecartee, 0) = 0"""):
            if a["personne_id"] is not None and a["extrait_id"] in self._moment:
                self.vu[a["personne_id"]][self._moment[a["extrait_id"]]].add(a["extrait_id"])
        # Une image relevée à la main compte comme regardée pour toutes les familles. Pour un lien ajouté par le créateur,
        # seulement si elle l'a été depuis : avant, personne ne pouvait l'y chercher.
        self._regarde: dict[str, set[int]] = defaultdict(set)
        a_la_main = {x["extrait_id"]: x["quand"] for x in c.execute(
            "SELECT extrait_id, MAX(cree_le) AS quand FROM lien WHERE session_id IS NULL AND retire = 0 GROUP BY extrait_id")}
        for t in self.types.values():
            self._regarde[t["famille_id"]] |= {x for x, quand in a_la_main.items() if not t["cree_le"] or quand >= t["cree_le"]}
        for t in c.execute("""SELECT t.extrait_id, t.famille_id FROM tache t JOIN session s ON s.id = t.session_id
                              WHERE t.etat = 'terminee' AND s.ecartee = 0 AND t.extrait_id IS NOT NULL"""):
            self._regarde[t["famille_id"]].add(t["extrait_id"])

    def _lire_liens(self, c: sqlite3.Connection) -> None:
        # (personne ou None, clé) -> extrait -> numéros des liens
        self.preuves: dict[tuple[int | None, Cle], dict[int, list[int]]] = defaultdict(lambda: defaultdict(list))
        for li in c.execute("""SELECT id, type_lien_id, extrait_id, apparition_id, personne_id, autre_personne_id, texte
                               FROM lien_retenu"""):
            if li["extrait_id"] not in self._moment or (li["apparition_id"] and li["personne_id"] is None):
                continue
            precise = self.types[li["type_lien_id"]]["precise"]
            if precise == "personne" and li["autre_personne_id"] is None:
                continue
            cles = [Cle(li["type_lien_id"], li["autre_personne_id"])]
            if li["texte"]:
                cles.append(Cle(li["type_lien_id"], None, li["texte"].casefold()))
            if li["autre_personne_id"] and self.types[li["type_lien_id"]]["cree_le"]:  # « avec qui » n'est pas toujours dit : le total compte tout
                cles.append(Cle(li["type_lien_id"]))
            for cle in cles:
                self.preuves[li["personne_id"], cle][li["extrait_id"]].append(li["id"])
        self._incertain: dict[tuple[int | None, Cle], set[int]] = defaultdict(set)
        for li in c.execute("SELECT type_lien_id, extrait_id, personne_id, autre_personne_id FROM lien_a_relire"):
            if li["extrait_id"] in self._moment:
                for autre in {li["autre_personne_id"]} | ({None} if self.types[li["type_lien_id"]]["cree_le"] else set()):
                    self._incertain[li["personne_id"], Cle(li["type_lien_id"], autre)].add(self._moment[li["extrait_id"]])
        # Un lien écarté compte encore dans le total de sa série, mais on n'en dit rien.
        visibles = lambda suivis: {cle: s for cle, s in suivis.items() if cle.type not in self.ecartes}
        self._complets = {p: self._suivre(p) for p in self.vu}
        self.suivis = {p: visibles(s) for p, s in self._complets.items()}
        self.scene = visibles(self._suivre(None))

    def _cherche(self, type_: sqlite3.Row) -> set[int]:
        """Les extraits où l'on a pu voir ce lien : sa famille y a été cherchée, et il n'était pas écarté."""
        return self._regarde[type_["famille_id"]] - self._absents.get(type_["id"], set())

    def _suivre(self, personne: int | None) -> dict[Cle, Suivi]:
        presence = self.vu[personne] if personne is not None else {n: set(m.extraits) for n, m in enumerate(self.moments)}
        siennes = {cle: extraits for (p, cle), extraits in self.preuves.items() if p == personne}
        suivis: dict[Cle, Suivi] = {}
        series: dict[str, dict[int, Counter]] = defaultdict(lambda: defaultdict(Counter))
        for cle, extraits in siennes.items():
            type_ = self.types[cle.type]
            if type_["serie"] and cle.autre is None and cle.texte is None:
                for x in extraits:
                    series[type_["serie"]][self._moment[x]][cle.type] += 1
            elif not type_["serie"]:
                regarde = self._cherche(type_)
                doute = self._incertain.get((personne, cle._replace(texte=None)), set())
                total = {n for n, vus in presence.items() if vus & regarde} | {self._moment[x] for x in extraits}
                suivis[cle] = Suivi(total - doute, {self._moment[x] for x in extraits} - doute)
        for moments in series.values():
            tranches = {}
            for n, comptes in moments.items():
                (premier, nb), *suite = comptes.most_common(2)
                if premier != CACHE and not (suite and suite[0][1] == nb):  # à égalité, on ne sait pas
                    tranches[n] = premier
            for type_ in {t for comptes in moments.values() for t in comptes} - {CACHE}:
                doute = self._incertain.get((personne, Cle(type_)), set())
                suivis[Cle(type_)] = Suivi(set(tranches) - doute, {n for n, t in tranches.items() if t == type_} - doute)
        return suivis

    def _lire_textes(self, c: sqlite3.Connection) -> None:
        """Les textes, et les liens qu'on y a relevés : ils se reprennent tels quels."""
        marques = ",".join("?" * len(self.evenements))
        d_ici = f"""(f.evenement_id IN ({marques}) OR a.evenement_id IN ({marques})
                     OR (a.id IS NOT NULL AND a.evenement_id IS NULL AND EXISTS (
                       SELECT 1 FROM anecdote_personne ap JOIN participation p ON p.personne_id = ap.personne_id
                       WHERE ap.anecdote_id = a.id AND p.evenement_id IN ({marques}))))"""
        self.textes = c.execute(
            f"""SELECT e.id, e.texte, e.anecdote_id FROM extrait e
                LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
                WHERE e.type = 'texte' AND {d_ici} ORDER BY e.anecdote_id IS NULL, e.id""", self.evenements * 3).fetchall()
        self.directs = [dict(li) for li in c.execute(
            f"""SELECT DISTINCT l.id, l.type_lien_id, l.extrait_id, l.apparition_id, l.personne_id, l.autre_personne_id, l.texte
                FROM lien_retenu l JOIN extrait e ON e.id = l.extrait_id AND e.type = 'texte'
                LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
                WHERE l.type_lien_id <> 'est_cite' AND (l.apparition_id IS NULL OR l.personne_id IS NOT NULL) AND {d_ici}
                ORDER BY l.id""", self.evenements * 3) if li["type_lien_id"] not in self.ecartes]

    # ---- Constats ----

    def _contexte(self, personne: int, cle: Cle) -> Suivi | None:
        return self.suivis.get(personne, {}).get(cle) or self.scene.get(cle)

    def _constat(self, type_: str, personne: int, cle: Cle, suivi: Suivi, dedans: set[int], dehors: set[int],
                 contexte: dict) -> Constat:
        dans = len(suivi.oui & dedans), len(suivi.total & dedans)
        hors = len(suivi.oui & dehors), len(suivi.total & dehors)
        return replace(
            self._simple(type_, personne, cle, suivi, suivi.total & dedans), contexte=contexte, dans=dans, hors=hors,
            hasard=fisher(dans[0], dans[1] - dans[0], hors[0], hors[1] - hors[0]))

    def _si_utile(self, type_: str, personne: int, cle: Cle, suivi: Suivi, dedans: set[int], dehors: set[int],
                  contexte: dict) -> Constat | None:
        """Le constat, s'il vaut la peine. Presque tous sont écartés ici : on compte avant de chercher les preuves."""
        dans, hors = (len(suivi.oui & dedans), len(suivi.total & dedans)), (len(suivi.oui & dehors), len(suivi.total & dehors))
        if min(dans[1], hors[1]) < MOMENTS_MIN or abs(_taux(dans) - _taux(hors)) < ECART_MIN - 1e-9:
            return None
        k = self._constat(type_, personne, cle, suivi, dedans, dehors, contexte)
        return k if self._utile(k) else None

    def _simple(self, type_: str, personne: int, cle: Cle, suivi: Suivi, moments: set[int]) -> Constat:
        """Le compte sans comparaison, avec ses preuves et le nombre de photos."""
        preuves = self.preuves[personne, cle]
        oui = {x: ids for x, ids in preuves.items() if self._moment[x] in moments & suivi.oui}
        vues = {self.fichier[x] for n in moments for x in self.vu[personne].get(n, ())}
        avec = {self.fichier[x] for x in oui}
        return Constat(type_, personne, cle.type, autre=cle.autre, texte=cle.texte,
                       dans=(len(moments & suivi.oui), len(moments)), photos=(len(avec), len(vues | avec)),
                       liens=tuple(sorted(i for ids in oui.values() for i in ids)), extraits=tuple(sorted(oui)))

    def _utile(self, k: Constat) -> bool:
        appui = k.dans[0] if k.ecart > 0 else k.hors[0]
        return (appui >= MOMENTS_MIN and min(k.dans[1], k.hors[1]) >= MOMENTS_MIN
                and abs(k.ecart) >= ECART_MIN - 1e-9 and k.hasard <= HASARD_MAX)

    def _evident(self, a: Cle, b: Cle) -> bool:
        ta, tb = self.types[a.type], self.types[b.type]
        return (a.type == b.type or (ta["serie"] is not None and ta["serie"] == tb["serie"])
                or ta["famille_id"] == tb["famille_id"] == "positions" or "est_seul_sur_l_image" in (a.type, b.type)
                or frozenset((a.type, b.type)) in _EVIDENCES)

    def _moities(self) -> tuple[set[int], set[int]]:
        """Les moments du début et ceux de la fin, chaque événement coupé en deux."""
        debut, fin = set(), set()
        for e in self.evenements:
            dates = {n: datetime.fromisoformat(m.date) for n, m in enumerate(self.moments) if m.evenement == e and m.date}
            if dates and (premier := min(dates.values())) < (dernier := max(dates.values())):
                milieu = premier + (dernier - premier) / 2
                debut |= {n for n, d in dates.items() if d <= milieu}
                fin |= {n for n, d in dates.items() if d > milieu}
        return debut, fin

    def _associations(self, personne: int) -> list[Constat]:
        suivis, trouves = self.suivis[personne], []
        for cle, suivi in suivis.items():
            if len(suivi.total) < 2 * MOMENTS_MIN or not suivi.oui or cle.texte:
                continue
            for autour, contexte in [*suivis.items(), *self.scene.items()]:
                if self._evident(cle, autour) or not MOMENTS_MIN <= len(contexte.oui) <= len(contexte.total) - MOMENTS_MIN:
                    continue
                if k := self._si_utile("association", personne, cle, suivi, contexte.oui, contexte.total - contexte.oui,
                                       _ecrire_contexte(autour)):
                    trouves.append(k)
        # « A avec B » et « B avec A » : on garde le plus grand écart, et à égalité celui qui dit ce que fait la personne.
        poids = lambda k: (abs(k.ecart), self.types[k.lien]["famille_id"] != "positions")
        meilleurs: dict[frozenset, Constat] = {}
        for k in trouves:
            paire = frozenset([Cle(k.lien, k.autre, k.texte), _lire_contexte(k.contexte)])
            if paire not in meilleurs or poids(k) > poids(meilleurs[paire]):
                meilleurs[paire] = k
        return self._un_par_serie(list(meilleurs.values()))

    def _duos(self, personne: int) -> list[Constat]:
        suivis, trouves = self.suivis[personne], []
        voisins = {cle.autre: s for cle, s in suivis.items() if cle.type == A_COTE}
        for cle, suivi in suivis.items():
            if cle.texte or self.types[cle.type]["famille_id"] == "positions":
                continue
            for autre, voisin in voisins.items():
                if cle.autre is not None or frozenset((cle.type, A_COTE)) in _EVIDENCES:
                    continue
                ailleurs = set().union(*(s.oui for a, s in voisins.items() if a != autre)) - voisin.oui
                if k := self._si_utile("duo", personne, cle, suivi, voisin.oui, ailleurs, _ecrire_contexte(Cle(A_COTE, autre))):
                    trouves.append(k)
        return self._un_par_serie(trouves)

    def _un_par_serie(self, constats: list[Constat]) -> list[Constat]:
        """« Sourit toujours » et « n'a jamais le visage neutre » au même endroit : un seul des deux, celui qui affirme."""
        gardes: dict[tuple, Constat] = {}
        for k in sorted(constats, key=lambda k: (k.ecart > 0, abs(k.ecart)), reverse=True):
            gardes.setdefault((self.types[k.lien]["serie"] or k.lien, k.autre, _lire_contexte(k.contexte)), k)
        return list(gardes.values())

    def _face_au_groupe(self, personne: int, cle: Cle, suivi: Suivi) -> Constat | None:
        autres = {p: self._suivi_ou_vide(p, cle) for p in self.suivis if p != personne}
        autres = {p: s for p, s in autres.items() if s.total}
        if not autres or not suivi.total:
            return None
        k = self._simple("ecart_au_groupe", personne, cle, suivi, suivi.total)
        hors = sum(len(s.oui) for s in autres.values()), sum(len(s.total) for s in autres.values())
        k = replace(k, contexte={"groupe": True}, hors=hors,
                    hasard=fisher(k.dans[0], k.dans[1] - k.dans[0], hors[0], hors[1] - hors[0]))
        return k

    def _suivi_ou_vide(self, personne: int, cle: Cle) -> Suivi:
        """Quelqu'un qui n'a jamais ce lien a quand même un total : les moments où on aurait pu le voir."""
        if cle in self.suivis[personne]:
            return self.suivis[personne][cle]
        type_ = self.types[cle.type]
        if type_["serie"]:
            meme = [s for k, s in self._complets[personne].items() if self.types[k.type]["serie"] == type_["serie"]]
            return Suivi(set(meme[0].total)) if meme else Suivi()
        doute = self._incertain.get((personne, cle._replace(texte=None)), set())
        return Suivi({n for n, vus in self.vu[personne].items() if vus & self._cherche(type_)} - doute)

    def _ecarts(self, personne: int) -> list[Constat]:
        trouves = []
        cles = {cle for s in self.suivis.values() for cle in s if cle.autre is None and cle.texte is None}
        for cle in cles:
            if self.types[cle.type]["famille_id"] == "positions":
                continue
            k = self._face_au_groupe(personne, cle, self._suivi_ou_vide(personne, cle))
            if not k or not self._utile(k):
                continue
            taux = [_taux((len(s.oui), len(s.total))) for p in self.suivis if (s := self._suivi_ou_vide(p, cle)).total and p != personne]
            if _taux(k.dans) > max(taux) or _taux(k.dans) < min(taux):
                trouves.append(k)
        return trouves

    def _evolutions(self, personne: int) -> list[Constat]:
        debut, fin = self._moities()
        essais = (self._si_utile("evolution", personne, cle, s, fin, debut, {"periode": "fin"})
                  for cle, s in self.suivis[personne].items() if not cle.texte and self.types[cle.type]["famille_id"] != "positions")
        return [k for k in essais if k]

    def _comptes(self, personne: int) -> tuple[list[Constat], list[Constat]]:
        habitudes, exceptions = [], []
        for cle, s in self.suivis[personne].items():
            if cle.type in _BANALS or cle.texte:
                continue
            k = self._simple("habitude", personne, cle, s, s.total)
            if k.dans[1] >= HABITUDE_TOTAL and _taux(k.dans) >= HABITUDE_TAUX:
                habitudes.append(k)
            elif k.dans[0] == 1 and k.dans[1] >= EXCEPTION_TOTAL:
                exceptions.append(replace(k, type="exception", texte=self._precision(k)))
        return habitudes, exceptions

    def _precision(self, k: Constat) -> str | None:
        """Une seule fois : autant dire quoi."""
        return next((cle.texte for (p, cle), x in self.preuves.items()
                     if p == k.personne and cle.type == k.lien and cle.texte and set(x) & set(k.extraits)), None)

    def _rarete(self, lien: str) -> int:
        return sum(len(s.oui) for suivis in self.suivis.values() for cle, s in suivis.items() if cle.type == lien and not cle.texte)

    def constats(self, personne: int) -> list[Constat]:
        """Les plus parlants d'abord, trois par type au plus, puis tout ce que disent les textes."""
        choisis: list[Constat] = []
        if personne in self.suivis:
            duos = self._duos(personne)
            deja = {(k.lien, k.contexte.get("autre")) for k in duos}
            associations = [k for k in self._associations(personne)
                            if not (k.contexte.get("lien") == A_COTE and (k.lien, k.contexte.get("autre")) in deja)]
            habitudes, exceptions = self._comptes(personne)
            compares = [associations, duos, self._ecarts(personne), self._evolutions(personne)]
            for groupe in compares:
                groupe.sort(key=lambda k: (-abs(k.ecart) * min(3.0, -math.log10(k.hasard)), k.lien))
            habitudes.sort(key=lambda k: (-_taux(k.dans), -k.dans[1], k.lien))
            exceptions.sort(key=lambda k: (self._rarete(k.lien), k.lien))
            listes = [liste[:PAR_TYPE] for liste in (*compares, habitudes, exceptions)]
            # À tour de rôle : si on dépasse le maximum, chaque type garde ses meilleurs.
            choisis = [liste[i] for i in range(PAR_TYPE) for liste in listes if i < len(liste)][:PAR_PERSONNE]
        return choisis + [_direct(li) for li in self.directs if li["personne_id"] == personne and li["apparition_id"]]

    def constats_du_groupe(self) -> list[Constat]:
        """Ce que les textes disent sans parler de quelqu'un en particulier, et le décor quand il est noté."""
        scene = []
        for cle, s in self.scene.items():
            if cle.texte is None and self.types[cle.type]["precise"] == "texte":
                continue  # « montre » sans dire quoi n'apprend rien
            extraits = self.preuves[None, cle]
            scene.append(Constat("direct", None, cle.type, texte=cle.texte, dans=(len(s.oui), len(s.total)),
                                 liens=tuple(sorted(i for ids in extraits.values() for i in ids)), extraits=tuple(sorted(extraits))))
        scene.sort(key=lambda k: (-k.dans[0], k.lien))
        return [_direct(li) for li in self.directs if not li["apparition_id"]] + scene[:PAR_PERSONNE]

    def croiser(self, personne: int, lien: str, contexte: dict, autre: int | None = None) -> Constat:
        """Un calcul demandé par un modèle. Rend un constat même décevant, ou explique pourquoi il n'y a rien à compter."""
        if personne not in self.suivis:
            raise DemandeRefusee(f"p{personne} n'est sur aucune image.")
        if lien not in self.types or lien in self.ecartes:
            raise DemandeRefusee(f"Le lien « {lien} » n'existe pas.")
        cle = Cle(lien, autre)
        suivi = self._suivi_ou_vide(personne, cle)
        if contexte.get("groupe"):
            if not (k := self._face_au_groupe(personne, cle, suivi)):
                raise DemandeRefusee("Rien à comparer dans le reste du groupe.")
            return k
        if periode := contexte.get("periode"):
            debut, fin = self._moities()
            if periode not in ("debut", "fin"):
                raise DemandeRefusee("La période est « debut » ou « fin ».")
            type_, dedans, dehors = "evolution", *((debut, fin) if periode == "debut" else (fin, debut))
        elif evenement := contexte.get("evenement"):
            tous = set(range(len(self.moments)))
            dedans = {n for n in tous if f"ev{self.moments[n].evenement}" == evenement}
            type_, dehors = "association", tous - dedans
        elif contexte.get("lien") in self.types:
            autour = self._contexte(personne, _lire_contexte(contexte))
            if not autour:
                raise DemandeRefusee("Ce contexte n'apparaît sur aucune image de cette personne.")
            type_, dedans, dehors = "association", autour.oui, autour.total - autour.oui
        else:
            raise DemandeRefusee("Contexte inconnu : lien, groupe, periode ou evenement.")
        k = self._constat(type_, personne, cle, suivi, dedans, dehors, contexte)
        if not k.dans[1] or not k.hors[1]:
            raise DemandeRefusee("Pas assez de moments pour comparer.")
        return k


def _direct(li: dict) -> Constat:
    return Constat("direct", li["personne_id"], li["type_lien_id"], autre=li["autre_personne_id"], texte=li["texte"],
                   liens=(li["id"],), extraits=(li["extrait_id"],))


def _ecrire_contexte(cle: Cle) -> dict:
    r: dict = {"lien": cle.type}
    if cle.autre is not None:
        r["autre"] = f"p{cle.autre}"
    if cle.texte is not None:
        r["texte"] = cle.texte
    return r


def _lire_contexte(contexte: dict) -> Cle:
    autre, texte = contexte.get("autre"), contexte.get("texte")
    return Cle(contexte.get("lien", ""), int(autre[1:]) if autre and autre[1:].isdigit() else None, texte and texte.casefold())


def numeroter(constats: Iterable[Constat], depuis: int = 1) -> list[Constat]:
    return [replace(k, id=f"c{n}") for n, k in enumerate(constats, depuis)]
