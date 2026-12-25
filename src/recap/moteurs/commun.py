"""Ce qu'on demande à un modèle, et ce qui se passe quand il ne peut pas répondre."""
import json
import re
from dataclasses import dataclass, replace


class ErreurMoteur(Exception):
    """Le modèle n'a pas pu répondre : absent, non connecté, limite atteinte. Le message est montré au créateur."""


@dataclass(frozen=True)
class Appel:
    consignes: str
    demande: dict
    schema: dict
    images: tuple[bytes, ...] = ()
    refus: tuple[str, ...] = ()  # pourquoi la réponse précédente a été refusée
    contexte: object = None  # la demande complète, pour un modèle qui tourne dans l'app

    @property
    def texte(self) -> str:
        message = json.dumps(self.demande, ensure_ascii=False, indent=1)
        if self.refus:
            message += "\n\nTa réponse précédente a été refusée :\n- " + "\n- ".join(self.refus) + "\nCorrige et recommence."
        return message

    def corriger(self, raisons: list[str]) -> "Appel":
        return replace(self, refus=tuple(raisons[:20]))


def lire_json(texte: str) -> dict:
    """Accepte un JSON entouré d'un bloc de code ou d'une phrase : certains modèles n'y résistent pas."""
    try:
        return json.loads(texte)
    except ValueError:
        if trouve := re.search(r"\{.*\}", texte, re.S):
            try:
                return json.loads(trouve[0])
            except ValueError:
                pass
        raise ErreurMoteur("Le modèle n'a pas répondu en JSON.") from None
