"""Ce que plusieurs domaines peuvent refuser."""


class Introuvable(Exception):
    """Le message est montré tel quel au créateur."""


class SessionRefusee(Exception):
    """Le message est montré tel quel au créateur."""
