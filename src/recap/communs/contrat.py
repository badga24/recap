"""Ce que les contrats partagent : le schéma d'une réponse, et le refus d'une réponse entière."""


class ReponseRefusee(Exception):
    """Les raisons sont renvoyées au modèle, qui peut recommencer."""

    def __init__(self, *raisons: str):
        super().__init__(" ".join(raisons))
        self.raisons = list(raisons)


TEXTE = {"type": "string"}
NOMBRE = {"type": "number"}
ENTIER = {"type": "integer"}


def objet(**champs: dict) -> dict:
    """Tout est demandé et rien d'autre n'est permis : c'est ce qu'attendent les réponses à schéma strict."""
    return {"type": "object", "properties": champs, "required": list(champs), "additionalProperties": False}


def liste(element: dict) -> dict:
    return {"type": "array", "items": element}


def ou_vide(champ: dict) -> dict:
    return {"anyOf": [champ, {"type": "null"}]}


def choix(*valeurs: str) -> dict:
    return {"type": "string", "enum": list(valeurs)}


def nettoyer(valeur):
    """Retire les champs vides qu'un schéma strict oblige à écrire."""
    if isinstance(valeur, dict):
        return {k: nettoyer(v) for k, v in valeur.items() if v is not None}
    return [nettoyer(v) for v in valeur] if isinstance(valeur, list) else valeur


def insister(moteur, appel, recevoir):
    """Demande, vérifie, et redemande une fois avec les raisons. Rend ce qui est reçu, et le modèle exact. Pour un travail que le créateur attend."""
    reponse, exact = moteur.repondre(appel)
    try:
        return recevoir(reponse), exact
    except ReponseRefusee as e:
        reponse, exact = moteur.repondre(appel.corriger(e.raisons))
        return recevoir(reponse), exact


def verifier_entete(reponse: object, contrat: str, champ: str | None = None, numero: int | None = None) -> dict:
    if not isinstance(reponse, dict):
        raise ReponseRefusee("La réponse doit être un objet JSON.")
    reponse = nettoyer(reponse)
    if reponse.get("contrat") != contrat:
        raise ReponseRefusee(f"Le contrat attendu est {contrat}.")
    if champ and reponse.get(champ) != numero:
        raise ReponseRefusee(f"« {champ} » doit valoir {numero}.")
    return reponse
