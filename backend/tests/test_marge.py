"""Fin prévue du chantier : les jours suivants sont une marge en cas de retard."""
from tests.test_api import admin_headers, client, payload  # noqa: F401  (fixture)


def _regler(c, h, **champs):
    p = c.get("/api/admin/parametres", headers=h).json()
    p.update(date_debut="2026-12-21", date_fin="2027-02-27", jours_fermes=[], **champs)
    return c.put("/api/admin/parametres", headers=h, json=p)


def test_sans_fin_prevue_rien_ne_change(client):  # noqa: F811
    h = admin_headers(client)
    assert _regler(client, h).status_code == 200
    cov = client.get("/api/admin/couverture", headers=h).json()
    assert cov["date_fin_prevue"] is None
    assert cov["resume"]["jours_marge"] == 0
    assert not any(j["marge"] for j in cov["jours"])
    assert client.get("/api/public/config").json()["date_fin_prevue"] is None


def test_jours_de_marge_hors_des_chiffres(client):  # noqa: F811
    h = admin_headers(client)
    assert _regler(client, h, date_fin_prevue="2027-02-12").status_code == 200
    # un jour prévu et un jour de marge : on peut s'inscrire aux deux
    r = client.post("/api/admin/volontaires", headers=h,
                    json=payload(tel="690000001", nom="Avec marge", jours=["2027-02-12", "2027-02-16"]))
    assert r.status_code in (200, 201)

    cov = client.get("/api/admin/couverture", headers=h).json()
    par_jour = {j["jour"]: j for j in cov["jours"]}
    assert cov["date_fin_prevue"] == "2027-02-12"
    assert par_jour["2027-02-12"]["marge"] is False and par_jour["2027-02-12"]["total"] == 1
    assert par_jour["2027-02-13"]["marge"] is True
    assert par_jour["2027-02-16"]["marge"] is True and par_jour["2027-02-16"]["total"] == 1

    resume = cov["resume"]
    prevus = [j for j in cov["jours"] if not j["marge"]]
    assert resume["jours_marge"] == 13                      # samedi 13 févr, puis deux semaines lun → sam
    assert resume["jours_chantier"] == len(prevus)
    assert resume["jours_vides"] == len(prevus) - 1          # les jours de marge vides ne sont pas comptés
    assert resume["sans_disponibilite"] == 0 and resume["hors_dates"] == 0

    assert client.get("/api/public/config").json()["date_fin_prevue"] == "2027-02-12"


def test_fin_prevue_hors_des_dates_refusee(client):  # noqa: F811
    h = admin_headers(client)
    assert _regler(client, h, date_fin_prevue="2027-03-01").status_code == 422
    assert _regler(client, h, date_fin_prevue="2026-12-01").status_code == 422
    # égale au dernier jour : acceptée, mais il n'y a alors pas de marge
    assert _regler(client, h, date_fin_prevue="2027-02-27").status_code == 200
    assert client.get("/api/admin/couverture", headers=h).json()["date_fin_prevue"] is None
