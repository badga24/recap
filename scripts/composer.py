"""Compose les musiques livrées avec l'app, par le calcul : aucun échantillon, aucun droit à demander.

    python scripts/composer.py        écrit lecteur/musiques/*.m4a

Chaque morceau boucle : la fin d'une note revient au début.
"""
import subprocess
import wave
from pathlib import Path
from tempfile import TemporaryDirectory

import imageio_ffmpeg
import numpy as np

HZ = 44_100
SORTIE = Path(__file__).resolve().parents[1] / "lecteur/musiques"
hasard = np.random.default_rng(12)


def frequence(note: int) -> float:
    return 440 * 2 ** ((note - 69) / 12)


def enveloppe(n: int, attaque: float, chute: float) -> np.ndarray:
    t = np.arange(n) / HZ
    return np.minimum(1, t / attaque) * np.exp(-t / chute)


def corde(note: int, duree: float, eclat: float = 0.5, tenue: float = 0.996) -> np.ndarray:
    """Une corde pincée (Karplus-Strong) : un bruit qui tourne dans une boucle et s'adoucit à chaque tour."""
    n, exacte = int(duree * HZ), HZ / frequence(note)
    tour = int(exacte - 0.5)
    son = np.zeros(n + tour + 2)
    bruit = hasard.uniform(-1, 1, tour + 2)
    son[:tour + 2] = np.convolve(bruit, [eclat, 1 - eclat], "same")
    part = exacte - 0.5 - tour  # accorde entre deux échantillons
    for debut in range(tour + 2, n + tour + 2, tour):
        fin = min(debut + tour, len(son))
        i = np.arange(debut, fin)
        lisse = lambda j: 0.5 * (son[j] + son[j - 1])
        son[i] = tenue * ((1 - part) * lisse(i - tour) + part * lisse(i - tour - 1))
    son = son[:n]
    son[-500:] *= np.linspace(1, 0, 500)
    return son


def marteau(note: int, duree: float) -> np.ndarray:
    """Un piano feutré : quelques harmoniques qui s'éteignent d'autant plus vite qu'elles sont hautes."""
    n, f = int(duree * HZ), frequence(note)
    t = np.arange(n) / HZ
    return sum(np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t) * np.exp(-t * (0.9 + 0.8 * k)) / k ** 1.8 for k in range(1, 7)) * enveloppe(n, 0.008, 3) * 0.7


def nappe(notes: list[int], duree: float) -> np.ndarray:
    n = int(duree * HZ)
    t = np.arange(n) / HZ
    son = sum(np.sin(2 * np.pi * frequence(x) * d * t + hasard.uniform(0, 6)) / 3 + 0.12 * np.sin(4 * np.pi * frequence(x) * d * t)
              for x in notes for d in (0.997, 1, 1.003))
    return son * np.minimum(1, np.minimum(t / 0.8, (duree - t) / 0.8)) / len(notes)


def frappe(sorte: str) -> np.ndarray:
    n = int((0.32 if sorte == "grave" else 0.14) * HZ)
    t = np.arange(n) / HZ
    if sorte == "grave":
        return np.sin(2 * np.pi * (48 * t + 14 * (1 - np.exp(-t * 28)))) * np.exp(-t * 13)
    bruit = np.diff(hasard.uniform(-1, 1, n + 1))
    if sorte == "claquement":
        return bruit * (np.exp(-t * 45) + 0.6 * (t > 0.011) * np.exp(-(t - 0.011) * 60)) * 0.55
    return bruit * np.exp(-t * 95) * 0.3  # maracas


class Morceau:
    def __init__(self, tempo: float, temps: int):
        self.pas = 60 / tempo
        self.longueur = int(temps * self.pas * HZ)
        self.gauche, self.droite = np.zeros(self.longueur), np.zeros(self.longueur)

    def poser(self, temps: float, son: np.ndarray, force: float, cote: float = 0) -> None:
        """cote : de -1 (gauche) à 1 (droite). Ce qui dépasse de la fin est posé au début."""
        i = (int(temps * self.pas * HZ) + np.arange(len(son))) % self.longueur
        np.add.at(self.gauche, i, son * force * (1 - cote) / 2)
        np.add.at(self.droite, i, son * force * (1 + cote) / 2)

    def ecrire(self, nom: str) -> None:
        son = np.stack([self.gauche, self.droite], 1)
        for retard, part in ((0.031, 0.2), (0.047, 0.16), (0.083, 0.1)):  # une petite pièce autour
            son = son + part * np.roll(son[:, ::-1], int(retard * HZ), 0)
        son -= son.mean(0)
        son = np.tanh(1.3 * son / np.quantile(np.abs(son), 0.999)) * 0.8
        SORTIE.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory() as t:
            brut = Path(t) / "m.wav"
            with wave.open(str(brut), "wb") as w:
                w.setnchannels(2), w.setsampwidth(2), w.setframerate(HZ)
                w.writeframes((son * 32767).astype("<i2").tobytes())
            subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(brut), "-c:a", "aac", "-b:a", "96k",
                            "-map_metadata", "-1", "-movflags", "+faststart", str(SORTIE / f"{nom}.m4a")], check=True)
        print(nom, f"{self.longueur / HZ:.0f} s")


def coin_du_feu() -> None:
    """Guitare en arpèges, calme."""
    m = Morceau(84, 64)
    accords = [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 53, 57, 60, 65], [43, 50, 55, 59, 67]]
    chant = {4: 72, 6: 71, 7: 67, 12: 69, 14: 67, 20: 72, 21: 74, 22: 76, 28: 74, 30: 71, 36: 76, 38: 74, 39: 72, 44: 69, 46: 72, 52: 69, 54: 67, 60: 67, 62: 71}
    for mesure in range(16):
        a = accords[mesure % 4]
        for n, (temps, i) in enumerate([(0, 0), (0.5, 2), (1, 3), (1.5, 4), (2, 1), (2.5, 3), (3, 4), (3.5, 2)]):
            m.poser(mesure * 4 + temps + hasard.uniform(0, 0.02), corde(a[i], 3, 0.62, 0.997), 0.62 if n == 0 else 0.42, 0.25 * (-1) ** i)
    for temps, note in chant.items():
        m.poser(temps, corde(note, 2.6, 0.5, 0.997), 0.6, 0.15)
    m.ecrire("coin-du-feu")


def grande_tablee() -> None:
    """Ukulélé, claquements de mains et sifflotement : joyeux."""
    m = Morceau(116, 64)
    accords = [[60, 64, 67, 72], [55, 62, 67, 71], [57, 60, 64, 69], [53, 60, 65, 69]]
    basses = [48, 43, 45, 41]
    air = [(0, 76), (1, 79), (1.5, 81), (2, 79), (3, 76), (4, 74), (5, 79), (6, 74), (8, 72), (9, 76), (9.5, 77), (10, 76), (11, 72), (12, 69), (13, 72), (14, 69)]
    for mesure in range(16):
        a, base = accords[mesure % 4], mesure * 4
        for temps, sens, force in [(0, 1, 0.5), (1, 1, 0.4), (1.5, -1, 0.3), (2.5, -1, 0.34), (3, 1, 0.42), (3.5, -1, 0.3)]:
            for n, note in enumerate(a[::sens]):
                m.poser(base + temps + n * 0.022, corde(note, 0.7, 0.55, 0.985), force, -0.2)
        for temps in (0, 2):
            m.poser(base + temps, corde(basses[mesure % 4], 0.8, 0.8, 0.99), 0.85)
            m.poser(base + temps, frappe("grave"), 0.75)
        for temps in (1, 3):
            m.poser(base + temps, frappe("claquement"), 0.5, 0.2)
        for temps in np.arange(0, 4, 0.5):
            m.poser(base + temps, frappe("maracas"), 0.3, 0.45)
    for tour in (1, 3):
        for temps, note in air:
            n = int(0.42 * HZ)
            t = np.arange(n) / HZ
            sifflet = np.sin(2 * np.pi * frequence(note) * t + 0.35 * np.sin(2 * np.pi * 5.5 * t)) * np.minimum(1, np.minimum(t / 0.03, (n / HZ - t) / 0.08))
            m.poser(tour * 16 + temps, sifflet, 0.26, 0.1)
    m.ecrire("grande-tablee")


def derniere_page() -> None:
    """Piano feutré et nappe : tendre, un peu nostalgique."""
    m = Morceau(72, 48)
    accords = [[45, 52, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 50, 59, 62]]
    air = [(0, 76), (2, 72), (3, 71), (4, 69), (7, 72), (8, 76), (10, 79), (11, 76), (12, 74)]
    for mesure in range(12):
        a = accords[mesure % 4]
        m.poser(mesure * 4, nappe(a[1:], 4.4 * m.pas), 0.3)
        for n, note in enumerate(a):
            m.poser(mesure * 4 + n * 0.5, marteau(note, 4), 0.42, -0.2 + n * 0.12)
        m.poser(mesure * 4 + 2.5, marteau(a[2] + 12, 3), 0.22, 0.3)
    for tour in range(3):
        for temps, note in air:
            m.poser(tour * 16 + temps, marteau(note + (12 if tour == 1 else 0), 4), 0.5, 0.12)
    m.ecrire("derniere-page")


if __name__ == "__main__":
    coin_du_feu()
    grande_tablee()
    derniere_page()
