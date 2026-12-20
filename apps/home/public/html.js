/** @type {Record<string, string>} */
const ENTITIES = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'};
/** Text for markup; the homepage build escapes the works' text with this too. @param {string} text */
export const escapeHtml = text => text.replace(/[&<>"]/g, c => ENTITIES[c]);
