// GitHub Pages serves files only, so there the game's own leaderboard server
// answers inside the page: same rules, same replay of every run, but the
// tables are kept in this browser and not shared.
import { answerApi } from '../server/api.js';
import { Board } from '../server/board.js';
import { loadLevels } from '../src/levels/load.js';

const network = window.fetch.bind(window);
let board;

const openBoard = async () => new Board(
  await loadLevels(async (name) => (await network(`src/levels/${name}`)).json()),
  '/data/board.json',
);

window.fetch = async (url, options = {}) => {
  if (typeof url !== 'string' || !url.startsWith('api/')) return network(url, options);
  board ??= openBoard();
  const answer = { status: 200, headers: {}, body: '' };
  const request = {
    method: options.method ?? 'GET',
    url: `/${url}`,
    headers: options.headers ?? {},
    async *[Symbol.asyncIterator]() {
      if (options.body) yield new TextEncoder().encode(options.body);
    },
  };
  const response = {
    writeHead(status, headers) {
      Object.assign(answer, { status, headers });
      return response;
    },
    end: (body) => void (answer.body = body),
  };
  await answerApi(await board, request, response);
  return new Response(answer.body, answer);
};
