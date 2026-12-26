"""Un service appelé avec la clé du créateur : Claude, ou tout service qui parle comme celui d'OpenAI
(OpenAI, Mistral, et sur l'ordinateur Ollama ou LM Studio). La clé est dans le trousseau du système."""
import base64
import json
import re
from urllib.parse import urlsplit

import httpx2
import keyring
import keyring.errors

from recap.moteurs.commun import Appel, ErreurMoteur, lire_json

_SERVICE = "recap"
_JETONS_MAX = 16_000
_DELAI = 15 * 60
_CHEZ_OLLAMA = re.compile(r"[:-]cloud$", re.I)  # « gpt-oss:120b-cloud » : demandé à Ollama sur cet ordinateur, mais il tourne chez eux


def garder_cle(moteur_id: int, cle: str) -> None:
    try:
        keyring.set_password(_SERVICE, f"moteur-{moteur_id}", cle)
    except keyring.errors.KeyringError as e:
        raise ErreurMoteur("Le trousseau du système ne répond pas : la clé ne peut pas être gardée en sûreté.") from e


def oublier_cle(moteur_id: int) -> None:
    try:
        keyring.delete_password(_SERVICE, f"moteur-{moteur_id}")
    except keyring.errors.KeyringError:
        pass  # déjà absente


def _cle(moteur_id: int) -> str | None:
    try:
        return keyring.get_password(_SERVICE, f"moteur-{moteur_id}")
    except keyring.errors.KeyringError:
        return None


def adresse_locale(adresse: str | None) -> bool:
    """Le service répond sur cet ordinateur. Il peut quand même confier le travail à un modèle en ligne : voir sur_place."""
    return urlsplit(adresse or "").hostname in ("127.0.0.1", "localhost", "::1")


def sur_place(reglages: dict) -> bool:
    """Le modèle tourne sur cet ordinateur : rien ne part sur Internet."""
    return adresse_locale(reglages.get("adresse")) and not _CHEZ_OLLAMA.search(reglages.get("modele") or "")


def etat(moteur_id: int, reglages: dict) -> tuple[bool, str]:
    if sur_place(reglages):
        return True, "Sur cet ordinateur"
    if adresse_locale(reglages.get("adresse")):  # Ollama s'y connecte avec son propre compte : pas de clé à donner ici
        return True, "En ligne, par Ollama"
    return (True, "Clé enregistrée") if _cle(moteur_id) else (False, "Il manque la clé")


def ouvrir(moteur_id: int, reglages: dict, modele: str | None):
    modele = modele or reglages.get("modele")
    if not modele:
        raise ErreurMoteur("Il faut choisir un modèle pour ce service.")
    if reglages.get("protocole") == "anthropic":
        return Claude(_cle(moteur_id), modele)
    return CommeOpenAI(reglages["adresse"], _cle(moteur_id), modele)


class Claude:
    def __init__(self, cle: str | None, modele: str, **options):
        import anthropic  # ici, car il prend plus d'une seconde à charger
        self._modele = modele
        self._client = anthropic.Anthropic(api_key=cle, timeout=_DELAI, **options)

    def repondre(self, appel: Appel) -> tuple[dict, str | None]:
        import anthropic
        images = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.b64encode(i).decode()}}
                  for i in appel.images]
        # En cas de refus, le service essaie un autre modèle. Haiku n'a pas cette possibilité.
        repli = {} if "haiku" in self._modele else {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}
        try:
            r = self._client.beta.messages.create(
                model=self._modele, max_tokens=_JETONS_MAX, system=appel.consignes,
                messages=[{"role": "user", "content": [*images, {"type": "text", "text": appel.texte}]}],
                output_config={"effort": "medium", "format": {"type": "json_schema", "schema": appel.schema}}, **repli)
        except anthropic.AuthenticationError as e:
            raise ErreurMoteur("La clé est refusée par Anthropic.") from e
        except anthropic.NotFoundError as e:
            raise ErreurMoteur(f"Le modèle « {self._modele} » n'existe pas.") from e
        except anthropic.RateLimitError as e:
            raise ErreurMoteur("Limite d'utilisation atteinte. Reprends plus tard.") from e
        except anthropic.APIStatusError as e:
            raise ErreurMoteur(f"Anthropic a refusé la demande : {e.message}") from e
        except anthropic.APIConnectionError as e:
            raise ErreurMoteur("Anthropic est injoignable. Vérifie la connexion.") from e
        if r.stop_reason != "end_turn":
            raise ErreurMoteur(f"Le modèle n'a pas fini sa réponse ({r.stop_reason}).")
        return lire_json(next((b.text for b in reversed(r.content) if b.type == "text"), "")), r.model


class CommeOpenAI:
    def __init__(self, adresse: str, cle: str | None, modele: str, **options):
        self._modele = modele
        self._client = httpx2.Client(base_url=adresse.rstrip("/") + "/", timeout=_DELAI,
                                     headers={"Authorization": f"Bearer {cle}"} if cle else {}, **options)

    def repondre(self, appel: Appel) -> tuple[dict, str | None]:
        images = [{"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{base64.b64encode(i).decode()}"}}
                  for i in appel.images]
        corps = {
            "model": self._modele,
            "messages": [{"role": "system", "content": appel.consignes},
                         {"role": "user", "content": [*images, {"type": "text", "text": appel.texte}]}],
            "response_format": {"type": "json_schema", "json_schema": {"name": "reponse", "strict": True, "schema": appel.schema}}}
        try:
            r = self._client.post("chat/completions", json=corps)
        except httpx2.HTTPError as e:
            raise ErreurMoteur("Ce service est injoignable. Vérifie l'adresse, et qu'il est lancé.") from e
        if r.status_code in (401, 403):
            raise ErreurMoteur("La clé est refusée par ce service.")
        if r.status_code == 429:
            raise ErreurMoteur("Limite d'utilisation atteinte. Reprends plus tard.")
        if r.is_error:
            raise ErreurMoteur(f"Ce service a refusé la demande ({r.status_code}) : {' '.join(r.text.split())[:300]}")
        try:
            contenu, exact = r.json()["choices"][0]["message"]["content"], r.json().get("model")
        except (ValueError, KeyError, IndexError, TypeError):
            raise ErreurMoteur("Ce service a répondu dans un format inconnu.") from None
        return lire_json(contenu or ""), exact or self._modele


def modeles_proposes(adresse: str) -> list[str]:
    """Les modèles d'un service sur l'ordinateur, pour ne pas avoir à taper leur nom."""
    try:
        r = httpx2.get(adresse.rstrip("/") + "/models", timeout=3)
        return sorted(m["id"] for m in r.json()["data"])
    except (httpx2.HTTPError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return []
