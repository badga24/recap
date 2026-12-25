"""Les modèles qui tournent dans l'app. Ils sont petits, libres (MIT ou Apache 2.0), et installés à la demande.

Un modèle spécialisé ne lit pas les consignes : il traduit sa sortie au format lier/1, et se tait dans le doute.
"""
import hashlib
import math
import os
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import httpx2
import numpy as np
from PIL import Image

from recap.moteurs.commun import Appel, ErreurMoteur


@dataclass(frozen=True)
class Poids:
    fichier: str
    adresse: str
    empreinte: str
    taille: int


_OPENCV = "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models"
_MEDIAPIPE = "https://storage.googleapis.com/mediapipe-models"
MODELES = {
    "visages": ("Trouver et reconnaître les visages", [
        Poids("yunet.onnx", f"{_OPENCV}/face_detection_yunet/face_detection_yunet_2023mar.onnx",
              "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4", 232_589),
        Poids("sface.onnx", f"{_OPENCV}/face_recognition_sface/face_recognition_sface_2021dec.onnx",
              "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79", 38_696_353)]),
    "expressions": ("Expressions, yeux et regard", [
        Poids("visage.task", f"{_MEDIAPIPE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
              "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff", 3_758_596)]),
    "postures": ("Debout, assis, bras levés", [
        Poids("posture.task", f"{_MEDIAPIPE}/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
              "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1", 9_398_198)]),
}


def _chemin(donnees: Path, poids: Poids) -> Path:
    return donnees / "modeles" / poids.fichier


def installe(donnees: Path, modele: str) -> bool:
    return all(_chemin(donnees, p).is_file() for p in MODELES[modele][1])


def installer(donnees: Path, modele: str, avancer: Callable[[float], None] = lambda _: None) -> None:
    """Télécharge et vérifie l'empreinte : un fichier changé ou coupé n'est jamais utilisé."""
    poids = MODELES[modele][1]
    total, recu = sum(p.taille for p in poids), 0
    for p in poids:
        cible = _chemin(donnees, p)
        if cible.is_file():
            recu += p.taille
            continue
        cible.parent.mkdir(parents=True, exist_ok=True)
        partiel, empreinte = cible.with_suffix(".partiel"), hashlib.sha256()
        try:
            with httpx2.stream("GET", p.adresse, follow_redirects=True, timeout=60) as r, partiel.open("wb") as f:
                r.raise_for_status()
                for morceau in r.iter_bytes(1 << 16):
                    f.write(morceau)
                    empreinte.update(morceau)
                    recu += len(morceau)
                    avancer(min(1.0, recu / total))
            if empreinte.hexdigest() != p.empreinte:
                raise ErreurMoteur("Le fichier téléchargé n'est pas celui attendu. Rien n'a été installé.")
            os.replace(partiel, cible)
        except httpx2.HTTPError as e:
            raise ErreurMoteur("Le téléchargement n'a pas abouti. Vérifie la connexion et réessaie.") from e
        finally:
            partiel.unlink(missing_ok=True)


def retirer(donnees: Path, modele: str) -> None:
    for p in MODELES[modele][1]:
        _chemin(donnees, p).unlink(missing_ok=True)


def ouvrir(nom: str, donnees: Path):
    genre = {"Recap": Positions, "Visages": Visages, "MediaPipe visage": Expressions, "MediaPipe posture": Postures}[nom]
    if genre is Positions:
        return Positions()
    if not installe(donnees, genre.modele):
        raise ErreurMoteur("Ce modèle n'est pas installé.")
    return genre(donnees)


# ---- Visages ----

class Visages:
    """YuNet trouve les visages, SFace en tire une empreinte comparable d'une photo à l'autre."""
    modele = "visages"
    SCORE_MIN = 0.75
    COTE_MIN = 24  # en pixels : plus petit, l'empreinte ne veut plus rien dire

    def __init__(self, donnees: Path):
        import cv2
        detecteur, reconnaissance = (str(_chemin(donnees, p)) for p in MODELES[self.modele][1])
        self._detecteur = cv2.FaceDetectorYN.create(detecteur, "", (320, 320), self.SCORE_MIN, 0.3, 200)
        self._reconnaissance = cv2.FaceRecognizerSF.create(reconnaissance, "")

    def chercher(self, im: Image.Image) -> list[tuple[tuple[float, float, float, float], bytes]]:
        """Un cadre de 0 à 1, et l'empreinte (128 nombres, de longueur 1)."""
        bgr = np.asarray(im)[:, :, ::-1].copy()
        h, l = bgr.shape[:2]
        self._detecteur.setInputSize((l, h))
        _, trouves = self._detecteur.detect(bgr)
        rendus = []
        for v in trouves if trouves is not None else ():
            if min(v[2], v[3]) < self.COTE_MIN:
                continue
            empreinte = self._reconnaissance.feature(self._reconnaissance.alignCrop(bgr, v)).flatten()
            x0, y0 = max(0.0, v[0] / l), max(0.0, v[1] / h)
            x1, y1 = min(1.0, (v[0] + v[2]) / l), min(1.0, (v[1] + v[3]) / h)
            rendus.append(((float(x0), float(y0), float(x1 - x0), float(y1 - y0)),
                           (empreinte / np.linalg.norm(empreinte)).astype(np.float32).tobytes()))
        return sorted(rendus, key=lambda r: r[0][0])  # de gauche à droite


# ---- Liens calculés à partir d'une image et des cadres ----

class _ParPersonne:
    """Regarde chaque visage à part, et rend une réponse au format du contrat."""

    def repondre(self, appel: Appel) -> tuple[dict, str | None]:
        demande = appel.contexte  # voir Demande, dans domaines/analyse/lier.py
        permis = {t["id"] for t in demande.json["liens_possibles"]}
        liens = [li for li in self._relever(demande.image, demande.cadres) if li["lien"] in permis]
        return {"contrat": demande.json["contrat"], "tache": demande.json["tache"], "liens": liens}, None

    def _relever(self, im: Image.Image, cadres: dict[str, tuple]) -> list[dict]:
        return [{"lien": lien, "personne": v} for v, cadre in cadres.items() for lien in self._regarder(im, cadre)]

    def _regarder(self, im: Image.Image, cadre: tuple) -> list[str]:
        raise NotImplementedError


class Positions(_ParPersonne):
    """Pas de modèle : un calcul à partir des cadres des visages."""

    def _relever(self, im, cadres):
        liens = []
        plus_grand = max((c[3] for c in cadres.values()), default=0)
        forme = im.width / im.height  # les cadres sont en proportion : on ramène tout à la hauteur
        for v, (x, y, l, h) in cadres.items():
            milieu = x + l / 2
            place = ("est_a_l_arriere_plan" if h < 0.45 * plus_grand else "est_au_centre" if 0.36 <= milieu <= 0.64 else "est_sur_le_cote")
            liens.append({"lien": place, "personne": v})
            if min(x, y) <= 0.004 or max(x + l, y + h) >= 0.996:
                liens.append({"lien": "est_coupe_par_le_cadre", "personne": v})
            if len(cadres) == 1:
                liens.append({"lien": "est_seul_sur_l_image", "personne": v})
        suite = sorted(cadres.items(), key=lambda c: c[1][0] + c[1][2] / 2)
        for i, (v, a) in enumerate(suite):
            # Le voisin le plus proche à droite, à la même distance de l'appareil.
            for w, b in suite[i + 1:]:
                taille = (a[3] + b[3]) / 2
                if min(a[3], b[3]) < 0.6 * max(a[3], b[3]):
                    continue
                ecart = ((b[0] + b[2] / 2) - (a[0] + a[2] / 2)) * forme
                if ecart <= 2.8 * taille and abs((a[1] + a[3] / 2) - (b[1] + b[3] / 2)) <= 1.3 * taille:
                    liens.append({"lien": "est_a_cote_de", "personne": v, "autre": w})
                break
        return liens


def _decouper(im: Image.Image, cadre: tuple, gauche: float, haut: float, droite: float, bas: float) -> tuple[Image.Image, tuple]:
    """Le visage et ce qui l'entoure, les marges étant comptées en tailles de visage."""
    x, y, l, h = cadre[0] * im.width, cadre[1] * im.height, cadre[2] * im.width, cadre[3] * im.height
    boite = (max(0, int(x - gauche * l)), max(0, int(y - haut * h)),
             min(im.width, int(x + (1 + droite) * l)), min(im.height, int(y + (1 + bas) * h)))
    return im.crop(boite), boite


class Expressions(_ParPersonne):
    """MediaPipe mesure 52 mouvements du visage. On n'en garde que ce qui est net."""
    modele = "expressions"

    def __init__(self, donnees: Path):
        from mediapipe.tasks.python import BaseOptions, vision
        self._regard = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(_chemin(donnees, MODELES[self.modele][1][0]))),
            output_face_blendshapes=True, output_facial_transformation_matrixes=True, num_faces=1))

    def _regarder(self, im, cadre):
        import cv2
        visage, _ = _decouper(im, cadre, 0.5, 0.5, 0.5, 0.5)
        serre, _ = _decouper(im, cadre, 0, 0, 0, 0)
        if min(serre.size) < 32:
            return []
        gris = cv2.cvtColor(np.asarray(serre.resize((128, 128))), cv2.COLOR_RGB2GRAY)
        liens = ["est_flou"] if cv2.Laplacian(gris, cv2.CV_64F).var() < 18 else []
        if visage.width < 320:
            visage = visage.resize((320, round(320 * visage.height / visage.width)))
        r = self._regard.detect(_pour_mediapipe(visage))
        if not r.face_blendshapes:
            return liens
        m = {b.category_name: b.score for b in r.face_blendshapes[0]}
        return liens + self.lire(m, _lacet(r.facial_transformation_matrixes[0]))

    @staticmethod
    def lire(m: dict[str, float], lacet: float) -> list[str]:
        """m : l'intensité de chaque mouvement, de 0 à 1. lacet : de combien de degrés la tête est tournée."""
        moyenne = lambda nom: (m[f"{nom}Left"] + m[f"{nom}Right"]) / 2
        sourire, bouche = moyenne("mouthSmile"), m["jawOpen"]
        liens = []
        if sourire > 0.5 and bouche > 0.3:
            liens.append("rit")
        elif sourire > 0.4:
            liens.append("sourit")
        elif max(moyenne("noseSneer"), m["mouthPucker"] - 0.35, m["cheekPuff"]) > 0.5:
            liens.append("fait_une_grimace")
        elif sourire < 0.15 and bouche < 0.12:
            liens.append("a_le_visage_neutre")
        clin = min(m["eyeBlinkLeft"], m["eyeBlinkRight"]), max(m["eyeBlinkLeft"], m["eyeBlinkRight"])
        if clin[0] > 0.6 and sourire < 0.4:  # un grand sourire plisse les yeux sans les fermer
            liens.append("a_les_yeux_fermes")
        elif clin[1] < 0.35:
            liens.append("a_les_yeux_ouverts")
        yeux = max(max(m[f"eyeLook{sens}{cote}"] for cote in ("Left", "Right")) for sens in ("In", "Out", "Up"))
        if clin[0] <= 0.6:
            if abs(lacet) < 14 and yeux < 0.45:
                liens.append("regarde_l_objectif")
            elif abs(lacet) > 28 or yeux > 0.75:
                liens.append("regarde_ailleurs")
        return liens


class Postures(_ParPersonne):
    """MediaPipe place les articulations. Sans jambes visibles, on ne dit rien."""
    modele = "postures"
    _VISIBLE = 0.65

    def __init__(self, donnees: Path):
        from mediapipe.tasks.python import BaseOptions, vision
        self._corps = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(_chemin(donnees, MODELES[self.modele][1][0]))), num_poses=1))

    def _regarder(self, im, cadre):
        zone, boite = _decouper(im, cadre, 2, 1.5, 2, 7.5)
        if min(zone.size) < 48:
            return []
        r = self._corps.detect(_pour_mediapipe(zone))
        if not r.pose_landmarks:
            return []
        points = [(boite[0] + p.x * zone.width, boite[1] + p.y * zone.height, p.visibility) for p in r.pose_landmarks[0]]
        nez = points[0]
        x, y, l, h = cadre[0] * im.width, cadre[1] * im.height, cadre[2] * im.width, cadre[3] * im.height
        if not (x - l * 0.3 <= nez[0] <= x + l * 1.3 and y - h * 0.3 <= nez[1] <= y + h * 1.3):
            return []  # c'est le corps du voisin
        return self.lire(points)

    @classmethod
    def lire(cls, p: list[tuple[float, float, float]]) -> list[str]:
        """p : les 33 points du corps (x, y, visibilité), l'axe y vers le bas."""
        liens = []
        vus = lambda *i: all(p[n][2] >= cls._VISIBLE for n in i)
        if vus(15, 16) and max(p[15][1], p[16][1]) < p[0][1]:  # les deux poignets plus haut que le nez
            liens.append("leve_les_bras")
        jambes = [(h, g, c) for h, g, c in ((23, 25, 27), (24, 26, 28)) if vus(h, g, c)]
        if jambes:
            droites = [_angle(p[h], p[g], p[c]) for h, g, c in jambes]
            cuisses = [abs(p[g][1] - p[h][1]) / (math.dist(p[g][:2], p[h][:2]) or 1) for h, g, _ in jambes]
            if min(droites) > 155 and min(cuisses) > 0.85:
                liens.append("est_debout")
            elif max(droites) < 135 and max(cuisses) < 0.6:
                liens.append("est_assis")
        return liens


def _pour_mediapipe(im: Image.Image):
    import mediapipe
    return mediapipe.Image(image_format=mediapipe.ImageFormat.SRGB, data=np.ascontiguousarray(im))


def _lacet(matrice) -> float:
    return math.degrees(math.atan2(-matrice[2][0], math.hypot(matrice[0][0], matrice[1][0])))


def _angle(a, b, c) -> float:
    u, v = (a[0] - b[0], a[1] - b[1]), (c[0] - b[0], c[1] - b[1])
    produit = (math.hypot(*u) * math.hypot(*v)) or 1
    return math.degrees(math.acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1]) / produit))))
