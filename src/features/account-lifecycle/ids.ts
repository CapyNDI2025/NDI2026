/** 32 caractères hexadécimaux : `getRandomValues` existe aussi hors contexte sécurisé (IP du réseau local), pas `randomUUID`. */
export function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
