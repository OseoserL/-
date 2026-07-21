// Utilitaires de gestion des auteurs.
// Format interne canonique : "Nom, Prénom; Nom, Prénom"

export function parseAuthors(str) {
  if (!str) return [];
  return str
    .split(/;|\band\b|&/i)
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => {
      if (a.includes(',')) {
        const [last, first] = a.split(',').map((s) => s.trim());
        return { last, first: first || '' };
      }
      // "Prénom Nom" -> dernier mot = nom de famille
      const parts = a.split(/\s+/);
      const last = parts.pop();
      return { last, first: parts.join(' ') };
    });
}

export function authorsToString(authors) {
  return authors
    .map((a) => (a.first ? `${a.last}, ${a.first}` : a.last))
    .join('; ');
}

// "Bourdieu, Pierre" -> "Bourdieu, P."
export function initials(first) {
  return first
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + '.')
    .join(' ');
}
