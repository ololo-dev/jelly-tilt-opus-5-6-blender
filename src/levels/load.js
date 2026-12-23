/**
 * Reads the levels, in the order they are played. `read(name)` gives the parsed
 * JSON of a file in this folder: the page fetches it, Node takes it from the disk.
 */
export async function loadLevels(read) {
  const names = await read('index.json');
  return Promise.all(names.map(async (name, i) => ({ number: i + 1, ...(await read(name)) })));
}
