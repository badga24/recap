"""Les gardes posées dans les boucles d'une scène sur mesure."""
import pytest

from recap.domaines.visuels.boucles import garder


@pytest.mark.parametrize(("avant", "apres"), [
    ("while (true) x();", "while (__tour()&&(true\n)) x();"),
    ("do { x() } while (y)", "do { x() } while (__tour()&&(y\n))"),
    ("for (;;) x()", "for (;__tour();) x()"),
    ("for (let i = 0; i < f(a, b); i++) x()", "for (let i = 0;__tour()&&( i < f(a, b)\n); i++) x()"),
    ("while (a // tant que\n) x()", "while (__tour()&&(a // tant que\n\n)) x()"),
    ("while (a) for (;b;) c()", "while (__tour()&&(a\n)) for (;__tour()&&(b\n);) c()"),
    ("const t = `a ${(() => { while (b) c() })()} }`;", "const t = `a ${(() => { while (__tour()&&(b\n)) c() })()} }`;"),
    ("const r = /[/)]while (/.test(x); while (r) y()", "const r = /[/)]while (/.test(x); while (__tour()&&(r\n)) y()"),
    ("n = a / b; while (n / 2) y(); // c", "n = a / b; while (__tour()&&(n / 2\n)) y(); // c"),
])
def test_chaque_boucle_a_sa_garde(avant, apres):
    assert garder(avant) == apres


@pytest.mark.parametrize("js", [
    "for (const x of liste) y(x)", "for (const k in objet) y(k)", "liste.while (x)", "const s = 'while (true)';", "/* for (;;) */ // while (1)", "`while (true)`",
    "for (;;", "while (true) } {", "const s = 'jamais fermé;\nwhile (true) x()"])
def test_ce_qui_n_est_pas_une_boucle_ou_pas_lisible_ne_change_pas(js):
    assert garder(js) == js
