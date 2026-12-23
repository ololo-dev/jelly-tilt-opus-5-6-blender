// Stand-ins for the few Node functions the leaderboard uses, so that it can
// run in a page: the tables are kept in localStorage instead of a file.
const drafts = new Map();
const keyOf = (file) => `lummock-pages:${file}`;

export const setImmediate = () => new Promise((resume) => setTimeout(resume));
export const dirname = (file) => file.slice(0, file.lastIndexOf('/'));
export const mkdir = async () => {};
export const writeFile = async (file, text) => void drafts.set(file, text);

export async function readFile(file) {
  const text = localStorage.getItem(keyOf(file));
  if (text === null) throw new Error(`No such file: ${file}`);
  return text;
}

export async function rename(from, to) {
  try {
    localStorage.setItem(keyOf(to), drafts.get(from) ?? localStorage.getItem(keyOf(from)));
    localStorage.removeItem(keyOf(from));
  } catch {
    // Without storage the tables live as long as the page.
  }
  drafts.delete(from);
}

/** The board only asks whether a level has changed, so a short hash (53 bits, not cryptographic) will do. */
export function createHash() {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  const hash = {
    update(text) {
      for (let i = 0; i < text.length; i += 1) {
        a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
        b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
      }
      return hash;
    },
    digest: () => (4294967296 * (2097151 & (b ^ (b >>> 13))) + ((a ^ (a >>> 16)) >>> 0)).toString(16),
  };
  return hash;
}
