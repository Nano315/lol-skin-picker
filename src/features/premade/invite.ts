/** Message complet : il suffit a un ami qui n'a pas encore l'app. */
export function inviteText(code: string): string {
  return `Join my Skin Picker room: ${code}. No app yet? Get it at https://skinpicker.app`;
}

/** Code de room trouve dans un texte colle, message d'invitation compris. */
export function findRoomCode(text: string): string | null {
  // Alphabet du serveur : majuscules et chiffres, sans I, O, 0 ni 1.
  return text.match(/\b[A-HJ-NP-Z2-9]{8}\b/)?.[0] ?? null;
}
