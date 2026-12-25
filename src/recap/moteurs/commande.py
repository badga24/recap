"""Claude Code et Codex, déjà installés et connectés sur l'ordinateur. Ils répondent sans aucun outil :
ni fichiers, ni commandes, ni Internet. Un texte ou une photo piégés n'ont donc aucune prise."""
import base64
import json
import subprocess
import tempfile
from pathlib import Path

from recap.moteurs.commun import Appel, ErreurMoteur, lire_json
from recap.socle import systeme

_DELAI = 15 * 60


def etat(programme: str) -> tuple[bool, str]:
    return (True, "Installé") if systeme.trouver(programme) else (False, "Pas installé sur cet ordinateur")


def _lancer(programme: str, options: list[str], entree: str, dossier: str) -> subprocess.CompletedProcess:
    chemin = systeme.trouver(programme)
    if not chemin:
        raise ErreurMoteur(f"« {programme} » n'est pas installé sur cet ordinateur.")
    try:
        return subprocess.run([chemin, *options], input=entree, capture_output=True, text=True, encoding="utf-8", errors="replace",
                              cwd=dossier, env=systeme.environnement(), timeout=_DELAI, creationflags=systeme.SANS_FENETRE)
    except subprocess.TimeoutExpired:
        raise ErreurMoteur("Le modèle n'a pas répondu à temps.") from None
    except OSError as e:
        raise ErreurMoteur(f"« {programme} » n'a pas pu démarrer.") from e


class ClaudeCode:
    def __init__(self, modele: str | None):
        self._modele = modele

    def repondre(self, appel: Appel) -> tuple[dict, str | None]:
        contenu = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                                "data": base64.b64encode(i).decode()}} for i in appel.images]
        message = {"type": "user", "message": {"role": "user", "content": [*contenu, {"type": "text", "text": appel.texte}]}}
        options = ["-p", "--restricted", "--strict-mcp-config", "--tools", "", "--no-session-persistence", "--input-format", "stream-json",
                   "--output-format", "stream-json", "--verbose", "--system-prompt", appel.consignes,
                   "--json-schema", json.dumps(appel.schema), *(["--model", self._modele] if self._modele else [])]
        with tempfile.TemporaryDirectory() as vide:
            r = _lancer("claude", options, json.dumps(message) + "\n", vide)
        bilan = next((m for ligne in reversed(r.stdout.splitlines()) if (m := _objet(ligne)).get("type") == "result"), None)
        if not bilan:
            raise ErreurMoteur(f"Claude Code s'est arrêté : {_fin(r.stderr or r.stdout)}")
        if bilan.get("is_error") or not (reponse := bilan.get("structured_output")):
            raise ErreurMoteur(f"Claude Code : {_fin(str(bilan.get('result') or bilan.get('subtype') or 'réponse vide'))}")
        return reponse, next(iter(bilan.get("modelUsage") or {}), self._modele)


class Codex:
    def __init__(self, modele: str | None):
        self._modele = modele

    def repondre(self, appel: Appel) -> tuple[dict, str | None]:
        with tempfile.TemporaryDirectory() as d:
            dossier = Path(d)
            (dossier / "schema.json").write_text(json.dumps(appel.schema), encoding="utf-8")
            images = []
            for n, i in enumerate(appel.images):
                (dossier / f"{n}.jpg").write_bytes(i)
                images += ["-i", f"{n}.jpg"]
            r = _lancer("codex", [
                "exec", "--ephemeral", "--ignore-user-config", "--skip-git-repo-check", "-s", "read-only",
                "--disable", "shell_tool", "--disable", "unified_exec", "-c", 'web_search="disabled"', *images,
                "--output-schema", "schema.json", "-o", "reponse.json", *(["-m", self._modele] if self._modele else []), "-",
            ], f"{appel.consignes}\n\n{appel.texte}", d)
            sortie = dossier / "reponse.json"
            if r.returncode or not sortie.is_file() or not sortie.read_text(encoding="utf-8").strip():
                raise ErreurMoteur(f"Codex : {_fin(r.stderr or r.stdout)}")
            return lire_json(sortie.read_text(encoding="utf-8")), self._modele


OUTILS = {"claude": ClaudeCode, "codex": Codex}


def _objet(ligne: str) -> dict:
    try:
        o = json.loads(ligne)
        return o if isinstance(o, dict) else {}
    except ValueError:
        return {}


def _fin(texte: str) -> str:
    return " ".join(texte.split())[-300:] or "aucune explication"
