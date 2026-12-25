"""Le pont pour les IA qui ne savent parler qu'à un programme : il passe leurs messages à l'app ouverte."""
import json
import sys
import urllib.error
import urllib.request


def relayer(adresse: str, entree=None, sortie=None) -> None:
    """Un message JSON par ligne, dans les deux sens."""
    entree, sortie = entree or sys.stdin.buffer, sortie or sys.stdout.buffer
    if not adresse.startswith(("http://", "https://")):
        sys.exit("L'adresse doit commencer par http.")
    for ligne in entree:
        if not ligne.strip():
            continue
        try:
            requete = urllib.request.Request(adresse, data=ligne, headers={"Content-Type": "application/json", "Accept": "application/json"})
            with urllib.request.urlopen(requete, timeout=300) as r:
                reponse = r.read()
        except urllib.error.HTTPError as e:
            reponse = _erreur(ligne, "Cet accès n'existe plus. Crée-en un autre dans les réglages de Recap." if e.code == 404 else f"Recap a répondu {e.code}.")
        except OSError:
            reponse = _erreur(ligne, "Recap n'est pas ouvert sur cet ordinateur. Lance-le, puis recommence.")
        if reponse:
            sortie.write(reponse.replace(b"\n", b" ") + b"\n")
            sortie.flush()


def _erreur(ligne: bytes, message: str) -> bytes:
    try:
        id_ = json.loads(ligne).get("id")
    except (ValueError, AttributeError):
        id_ = None
    if id_ is None:  # une notification n'attend rien
        return b""
    return json.dumps({"jsonrpc": "2.0", "id": id_, "error": {"code": -32000, "message": message}}).encode()
