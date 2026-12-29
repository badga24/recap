"""La porte du wifi : devant l'app, elle ne laisse passer que les appareils qui ont donné un code.

Un appareil sans accès ne voit qu'une page, celle où l'on donne le code. Ni l'interface, ni les photos, ni l'API.
Une fois entré, il a toute l'app, sauf les routes marquées ICI (routes/commun.py).
"""
from html import escape
from pathlib import Path
from typing import Protocol

from fastapi import Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response
from starlette.types import ASGIApp, Receive, Scope, Send

from recap.entrees.routes.commun import A_DISTANCE
from recap.socle import langues

ENTREE = "/entrer"
COOKIE = "recap_appareil"
_TAILLE_CODE = 100
_ENTETES = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; "
                                       "form-action 'none'; base-uri 'none'; frame-ancestors 'none'"}


class Acces(Protocol):
    def entrer(self, code: str, navigateur: str, ancien: str | None = None) -> str | None: ...
    def reconnaitre(self, jeton: str | None) -> bool: ...


class Porte:
    def __init__(self, app: ASGIApp, acces: Acces, hote: str, donnees: Path):
        self._app, self._acces, self._hote, self._donnees = app, acces, hote, donnees

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return
        requete = Request(scope, receive)
        if (reponse := await self._arreter(requete)) is None:
            scope[A_DISTANCE] = True
            await self._app(scope, receive, send)
            return
        reponse.headers.update(_ENTETES)
        await reponse(scope, receive, send)

    async def _arreter(self, requete: Request) -> Response | None:
        """La réponse de la porte, ou rien si l'appareil peut passer."""
        # L'adresse exacte : un site qui ferait pointer son nom vers cet ordinateur est refusé.
        if requete.headers.get("host") != self._hote:
            return self._refuser("Accès refusé.", 403)
        chemin = requete.scope["path"]
        if chemin == ENTREE and requete.method == "POST":
            return await self._entrer(requete)
        if chemin == ENTREE and requete.method in ("GET", "HEAD"):
            return HTMLResponse(_page(langues.lire(self._donnees)))
        if self._acces.reconnaitre(requete.cookies.get(COOKIE)):
            return None
        if chemin == "/" and requete.method in ("GET", "HEAD"):
            return RedirectResponse(ENTREE, status_code=303)
        return self._refuser("Cet appareil n'a plus accès à Recap. Scanne de nouveau le QR code affiché sur l'ordinateur.", 401)

    async def _entrer(self, requete: Request) -> Response:
        if requete.headers.get("origin", f"http://{self._hote}") != f"http://{self._hote}":
            return self._refuser("Accès refusé.", 403)
        corps = bytearray()
        async for morceau in requete.stream():
            corps += morceau
            if len(corps) > _TAILLE_CODE:
                return Response(status_code=413)
        jeton = await run_in_threadpool(self._acces.entrer, corps.decode(errors="replace"), requete.headers.get("user-agent", ""),
                                        requete.cookies.get(COOKIE))
        if jeton is None:
            return self._refuser("Ce code n'est pas bon, ou a déjà servi. Prends celui affiché en ce moment sur l'ordinateur.", 403)
        reponse = Response(status_code=204)
        # Pas de « secure » : l'adresse est en http. Le script de la page ne peut pas lire le jeton, et un autre site ne peut pas s'en servir.
        reponse.set_cookie(COOKIE, jeton, httponly=True, samesite="strict", path="/")
        return reponse

    def _refuser(self, message: str, statut: int) -> JSONResponse:
        return JSONResponse({"detail": langues.traduire(message, langues.lire(self._donnees))}, status_code=statut)


def _page(langue: str) -> str:
    """Tout est dans la page : un appareil sans accès ne peut rien charger d'autre. Les couleurs sont celles de l'image de marque."""
    textes = {
        "TITRE": langues.dire("Ouvrir Recap sur cet appareil", langue),
        "AIDE": langues.dire("Sur l'ordinateur où Recap est installé, ouvre les réglages, puis « Sur un autre appareil ». Scanne le QR code, ou recopie le code ici.", langue),
        "CODE": langues.dire("Code", langue),
        "ENTRER": langues.dire("Entrer", langue),
        "PANNE": langues.dire("L'ordinateur ne répond pas. Vérifie que Recap y est ouvert, et que les deux appareils sont sur le même wifi.", langue),
        "LANGUE": langue,
    }
    page = _MODELE
    for nom, texte in textes.items():
        page = page.replace(f"%{nom}%", escape(texte))
    return page


_MODELE = """<!doctype html>
<html lang="%LANGUE%">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Recap</title>
<style>
:root { color-scheme: light dark; }
body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; font: 1rem/1.5 system-ui, sans-serif;
  background: light-dark(#fffbfd, #1f1019); color: light-dark(#3d1d36, #f8e9f3); }
main { box-sizing: border-box; width: 100%; max-width: 26rem; padding: 1.5rem; }
h1 { font-size: 1.5rem; line-height: 1.25; margin: 0 0 .5rem; }
p { margin: 0; color: light-dark(#765a6f, #cbaec2); }
label { display: block; margin-top: 1.5rem; font-weight: 600; }
input { box-sizing: border-box; width: 100%; margin-top: .25rem; padding: .75rem; font: 1.5rem ui-monospace, monospace; letter-spacing: .1em;
  text-align: center; text-transform: uppercase; color: inherit; background: transparent; border: 1px solid #9a7a91; border-radius: .75rem; }
button { width: 100%; margin-top: 1rem; padding: .75rem; font: inherit; font-weight: 600; border: 0; border-radius: 99rem;
  background: light-dark(#3d1d36, #ebc0dc); color: light-dark(#fff, #3d1d36); }
button:disabled { opacity: .5; }
:focus-visible { outline: 3px solid light-dark(#a03a76, #f0a6cf); outline-offset: 2px; }
#message { margin-top: 1rem; color: inherit; }
</style>
</head>
<body>
<main>
<h1>%TITRE%</h1>
<p>%AIDE%</p>
<form>
<label>%CODE%<input name="code" required maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
<button>%ENTRER%</button>
</form>
<p id="message" role="status" data-panne="%PANNE%"></p>
</main>
<script>
const formulaire = document.querySelector("form"), message = document.getElementById("message"), bouton = document.querySelector("button");
async function entrer(code) {
  bouton.disabled = true;
  message.textContent = "";
  try {
    const reponse = await fetch("/entrer", { method: "POST", body: code });
    if (reponse.ok) return location.replace("/");
    message.textContent = (await reponse.json()).detail;
  } catch {
    message.textContent = message.dataset.panne;
  }
  bouton.disabled = false;
}
formulaire.addEventListener("submit", (e) => { e.preventDefault(); entrer(formulaire.elements.code.value); });
function scanner() {
  const code = /^#([0-9A-Z]{4}-[0-9A-Z]{4})$/.exec(location.hash)?.[1]; // sinon, c'est l'adresse d'un écran de l'app
  if (!code) return;
  history.replaceState(null, "", location.pathname);
  entrer(code);
}
addEventListener("hashchange", scanner);
scanner();
</script>
</body>
</html>
"""
