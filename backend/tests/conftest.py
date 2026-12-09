"""Réglages communs à tous les tests."""
from datetime import date

import pytest


@pytest.fixture(autouse=True)
def avant_le_chantier(monkeypatch):
    """Les tests utilisent des dates fixes (chantier par défaut : 23 nov. 2026 → 23 janv. 2027).
    Sans date du jour fixe, les jours « passés » deviennent figés à mesure que le temps avance et les
    tests échouent. Par défaut on se place donc avant le chantier ; un test peut choisir une autre date."""
    from app import services

    monkeypatch.setattr(services, "aujourd_hui", lambda: date(2026, 11, 1))
