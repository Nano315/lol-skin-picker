/**
 * La page ouvre l'app dans la room, ou la fait installer. La beta a la sienne :
 * ses rooms sont sur un autre serveur.
 */
const JOIN_PAGE =
  import.meta.env.MODE === "staging"
    ? "https://skinpicker.app/join?beta"
    : "https://skinpicker.app/join";

/** Le code est apres le `#` : le navigateur ne l'envoie pas au site. */
export function inviteText(code: string): string {
  return `Join my Skin Picker room: ${JOIN_PAGE}#${code}`;
}

/** Code de room trouve dans un texte colle, message d'invitation compris. */
export function findRoomCode(text: string): string | null {
  // Alphabet du serveur : majuscules et chiffres, sans I, O, 0 ni 1.
  return text.match(/\b[A-HJ-NP-Z2-9]{8}\b/)?.[0] ?? null;
}
