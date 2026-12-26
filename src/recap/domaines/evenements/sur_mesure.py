"""Les liens ajoutés par le créateur : ce qu'il veut faire repérer en plus de liens.md, avec sa règle.

L'app ne juge pas ce qu'il demande. Chaque lien a sa propre famille : on sait ainsi où il a déjà été cherché, et ses totaux sont justes.
"""
import sqlite3
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints, ValidationError

from recap import moteurs
from recap.communs import masque, sessions
from recap.communs.contrat import TEXTE, ReponseRefusee, choix, insister, objet, ou_vide, verifier_entete
from recap.communs.erreurs import Introuvable
from recap.communs.sessions import SessionRefusee
from recap.domaines.evenements.liens import LienRefuse
from recap.moteurs import Appel
from recap.socle import langues
from recap.socle.base import en_une_fois
from recap.socle.langues import NOMS

_PREFIXE = "perso_"  # l'identifiant part vers les modèles : le nom du lien n'y est pas, il peut contenir un prénom


class Fiche(BaseModel):
    libelle: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]  # « porte un déguisement »
    regle: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
    source: Literal["image", "texte"] = "image"
    concerne: Literal["personne", "extrait"] = "personne"
    precise: Literal["rien", "personne", "texte"] = "rien"
    confiance: bool = False  # vrai : utilisé sans attendre la relecture

    @property
    def fiabilite(self) -> str:
        return "B" if self.confiance else "C"

    @property
    def nom_de_famille(self) -> str:
        return self.libelle[0].upper() + self.libelle[1:]

    @property
    def prerequis(self) -> str | None:
        return "visages" if self.source == "image" and self.concerne == "personne" else None

    def en_type(self) -> dict:
        """Comme dans la base, pour l'essayer avant de l'enregistrer."""
        return {"id": f"{_PREFIXE}0", "serie": None, **{k: getattr(self, k) for k in ("libelle", "regle", "source", "concerne", "precise")}}


def lister(c: sqlite3.Connection) -> list[dict]:
    """« servi » : des modèles l'ont déjà cherché, ou des liens existent."""
    return [{**{k: t[k] for k in ("id", "libelle", "regle", "source", "concerne", "precise")},
             "confiance": t["fiabilite"] != "C", "servi": bool(t["servi"])} for t in c.execute(
        """SELECT t.*, f.type_extrait AS source,
                  EXISTS (SELECT 1 FROM lien WHERE type_lien_id = t.id) OR EXISTS (SELECT 1 FROM tache WHERE famille_id = f.id) AS servi
           FROM type_lien t JOIN famille f ON f.id = t.famille_id WHERE f.perso = 1 AND f.actif = 1 ORDER BY t.rowid""")]


def ajouter(c: sqlite3.Connection, f: Fiche) -> str:
    with en_une_fois(c):
        _verifier(c, f)
        # Un numéro ne resert jamais : les histoires écrites citent encore les liens supprimés.
        dernier = c.execute("SELECT MAX(CAST(substr(id, ?) AS INTEGER)) FROM famille WHERE perso = 1", (len(_PREFIXE) + 1,)).fetchone()[0]
        id_ = f"{_PREFIXE}{(dernier or 0) + 1}"
        c.execute("INSERT INTO famille(id, nom, type_extrait, prerequis_id, perso) VALUES (?, ?, ?, ?, 1)",
                  (id_, f.nom_de_famille, f.source, f.prerequis))
        c.execute("""INSERT INTO type_lien(id, famille_id, libelle, concerne, precise, fiabilite, regle, cree_le)
                     VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)""",
                  (id_, id_, f.libelle, f.concerne, f.precise, f.fiabilite, f.regle))
    return id_


def modifier(c: sqlite3.Connection, id_: str, f: Fiche) -> None:
    """Une règle changée se cherche de nouveau partout. Ce que le créateur a confirmé ou refusé reste."""
    with en_une_fois(c):
        avant = _lire(c, id_)
        _verifier(c, f, id_)
        if avant["servi"] and any(avant[k] != getattr(f, k) for k in ("source", "concerne", "precise")):
            raise LienRefuse("Ce lien a déjà servi : on ne peut plus changer où il se cherche, ni ce qu'il précise. Crée-en un autre.")
        c.execute("UPDATE famille SET nom = ?, type_extrait = ?, prerequis_id = ? WHERE id = ?", (f.nom_de_famille, f.source, f.prerequis, id_))
        c.execute("UPDATE type_lien SET libelle = ?, regle = ?, concerne = ?, precise = ?, fiabilite = ? WHERE id = ?",
                  (f.libelle, f.regle, f.concerne, f.precise, f.fiabilite, id_))
        if avant["regle"] != f.regle:
            c.execute("DELETE FROM lien WHERE id IN (SELECT id FROM lien_juge WHERE type_lien_id = ? AND session_id IS NOT NULL AND faux = 0 AND confirme = 0)",
                      (id_,))
            c.execute("DELETE FROM tache WHERE famille_id = ? AND etat IN ('terminee', 'echouee')", (id_,))


def supprimer(c: sqlite3.Connection, id_: str) -> None:
    """Ses liens ne comptent plus. Ils sont gardés, retirés : une histoire qui s'appuie dessus est signalée à revoir."""
    with en_une_fois(c):
        _lire(c, id_)
        c.execute("UPDATE lien SET retire = 1 WHERE type_lien_id = ?", (id_,))
        c.execute("DELETE FROM tache WHERE famille_id = ? AND etat = 'attente'", (id_,))
        c.execute("UPDATE type_lien SET actif = 0 WHERE id = ?", (id_,))
        c.execute("UPDATE famille SET actif = 0 WHERE id = ?", (id_,))


def _lire(c: sqlite3.Connection, id_: str) -> dict:
    if lu := next((t for t in lister(c) if t["id"] == id_), None):
        return lu
    raise Introuvable("Ce lien n'existe plus. Recharge la page.")


def _verifier(c: sqlite3.Connection, f: Fiche, sauf: str | None = None) -> None:
    if f.concerne == "extrait" and f.precise == "personne":
        raise LienRefuse("Sans personne, ce lien ne peut pas dire avec qui.")
    if any(t["libelle"].casefold() == f.libelle.casefold() for t in c.execute("SELECT libelle FROM type_lien WHERE actif = 1 AND id IS NOT ?", (sauf,))):
        raise LienRefuse("Un lien porte déjà ce nom.")


# ---- D'une conversation à une fiche : le contrat decrire_lien/1 ----

CONTRAT = "decrire_lien/1"
CONSIGNES = """Le créateur d'un récap de groupe te dit avec ses mots ce qu'il veut faire repérer dans ses photos ou ses textes. \
Fais-en une fiche, qu'un autre modèle suivra photo par photo, ou texte par texte. « echange » est votre conversation, « fiche » la fiche \
du moment, qu'il a pu retoucher : pars d'elle, et change seulement ce qu'il demande dans son dernier message.
1. regle : quand le noter, et quand ne pas le noter. Deux phrases courtes, 250 caractères en tout : ce qui se voit ou se lit, puis le cas limite le plus probable.
2. Reste fidèle à sa demande : ne la juge pas, ne l'adoucis pas, ne la remplace pas par une autre. Si elle parle de ce qui ne se voit pas \
directement, une humeur par exemple, la règle dit à quels signes la reconnaître.
3. source : « image » pour des photos, « texte » pour des anecdotes et des documents. Sans indication, « image ».
4. concerne : « personne » si on veut savoir qui, « extrait » si cela concerne la photo ou le texte entier.
5. precise : « texte » s'il veut savoir quoi ou lequel, « personne » s'il veut savoir avec qui, sinon « rien ».
6. libelle : quelques mots, 60 caractères au plus, à la troisième personne. Il se lit après un prénom (« porte un déguisement ») ou, \
pour « extrait », après « l'image » ou « le texte » (« montre un gâteau »). Sans prénom, sans point, \
et sans mot qui s'accorde au féminin ou au masculin : « porte un déguisement », pas « est déguisé ».
7. Les personnes sont des variables, {p1}. Dans un texte, garde-les telles quelles. Sur une photo, le modèle ne sait pas qui est {p1} : \
n'en écris aucune. « Qui trinque avec {p1} ? » devient « trinque avec », avec « precise » à « personne » : l'app retrouvera {p1}.
8. Ne change pas les champs cités dans « verrouilles ».
9. reponse : ce que tu lui réponds, en le tutoyant. Une ou deux phrases courtes et simples : le choix que tu as fait et qu'il pourrait vouloir changer, \
en question si elle est utile. Ne recopie pas la fiche, il la voit.
10. S'il élargit sa demande (« compte aussi les chapeaux »), élargis la règle et le libellé : c'est lui qui décide. S'il demande d'emblée des choses \
sans rapport (« qui danse, et qui a un chien »), mets dans la fiche celle qu'il cite d'abord, et propose-lui d'ajouter l'autre à part, pour les \
distinguer dans le récap. S'il préfère tout garder ensemble, fais-le."""
SCHEMA = objet(contrat=choix(CONTRAT), regle=TEXTE, source=choix("image", "texte"), concerne=choix("personne", "extrait"),
               precise=choix("rien", "personne", "texte"), libelle=TEXTE, reponse=TEXTE)
FIGES = ("source", "concerne", "precise")


class Message(BaseModel):
    de: Literal["createur", "ia"]
    texte: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


def consignes(langue: str) -> str:
    return f"{CONSIGNES}\n\nRéponds en {NOMS[langue]}, uniquement avec le JSON demandé."


def proposer(c: sqlite3.Connection, donnees: Path, echange: list[Message], fiche: Fiche | None, fige: bool, moteur_id: int, modele: str | None) -> dict:
    """La fiche après le dernier message, et ce que l'IA en dit. Rien n'est enregistré : l'interface garde la conversation."""
    m = sessions.moteur_ou_erreur(c, donnees, moteur_id, "textes")
    if m["genre"] == "mcp":
        raise SessionRefusee("Choisis un modèle que l'app peut appeler elle-même.")
    cacher = masque.Masque(c).cacher
    demande = {"contrat": CONTRAT, "echange": [{"de": x.de, "texte": cacher(x.texte)} for x in echange]}
    if fiche:
        demande["fiche"] = {"libelle": cacher(fiche.libelle), "regle": cacher(fiche.regle), **{k: getattr(fiche, k) for k in FIGES}}
        if fige:
            demande["verrouilles"] = list(FIGES)
    gardes = {k: getattr(fiche, k) for k in FIGES} if fiche and fige else {}
    noms = masque.prenoms(c)
    try:
        (rendue, reponse), exact = insister(moteurs.ouvrir(m, modele, donnees), Appel(consignes(langues.lire(donnees)), demande, SCHEMA),
                                          lambda r: _lire_reponse(r, gardes, noms))
    except ReponseRefusee as e:
        raise SessionRefusee("Le modèle n'a pas respecté le format. Réessaie, ou choisis-en un autre.") from e
    # Une trace, pour proposer la même IA la prochaine fois.
    s = sessions.ouvrir(c, "decrire_lien", moteur_id, modele or exact, etat="terminee")
    c.execute("UPDATE session SET fin = CURRENT_TIMESTAMP WHERE id = ?", (s,))
    return {**rendue.model_dump(exclude={"confiance"}), "reponse": reponse}


def _lire_reponse(reponse: object, gardes: dict, noms: dict[int, str]) -> tuple[Fiche, str]:
    r = verifier_entete(reponse, CONTRAT)
    champ = lambda k: masque.montrer(str(r.get(k) or ""), noms)
    try:
        fiche = Fiche(**{k: r.get(k) for k in FIGES} | gardes, libelle=champ("libelle"), regle=champ("regle"))
    except ValidationError as e:
        raise ReponseRefusee(*(f"« {x['loc'][0]} » : {x['msg']}" for x in e.errors())) from e
    if fiche.concerne == "extrait" and fiche.precise == "personne":
        raise ReponseRefusee("« precise » ne peut pas valoir « personne » si la fiche concerne l'extrait.")
    return fiche, champ("reponse")[:600]
