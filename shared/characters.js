// Reuse the same catalog as the existing game.
import '../client/characters/catalog.js';
export const CHARACTER_IDS = globalThis.GULI_CHARACTERS.map(character=>character.id);
