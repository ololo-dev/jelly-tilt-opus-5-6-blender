/**
 * What the page asks the server for the tables:
 *   GET  /api/level?number=3&name=Ada   the table of a level, and Ada's own row
 *   GET  /api/world?name=Ada            the table of the world
 *   GET  /api/run?number=3&name=Ada     Ada's recording, to be watched
 *   POST /api/run {level, name, recording}
 */
import { HOUSE, isName } from '../src/rules/ranking.js';
import { isRecording } from '../src/rules/recording.js';

const LARGEST_BODY = 200_000;

/** Something the caller did wrong, with the status that says so. */
class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new Refusal(415, 'Send JSON');
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > LARGEST_BODY) throw new Refusal(413, 'Too long');
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new Refusal(400, 'Not JSON');
  }
}

function levelFrom(board, value) {
  const number = Number(value);
  if (!board.levels.some((level) => level.number === number)) throw new Refusal(404, 'No such level');
  return number;
}

async function enterRun(board, request) {
  const { level, name, recording } = (await readJson(request)) ?? {};
  const number = levelFrom(board, level);
  if (!isName(name) || name === HOUSE) throw new Refusal(400, 'Not a name one can have');
  if (!isRecording(recording)) throw new Refusal(400, 'Not a recording of a run');
  const result = await board.enter(number, name, recording);
  if (!result) throw new Refusal(422, 'It does not reach the flag');
  return result;
}

async function giveRun(board, params) {
  const recording = await board.recording(levelFrom(board, params.get('number')), params.get('name'));
  if (!recording) throw new Refusal(404, 'No such run');
  return { recording };
}

const ANSWERS = {
  'GET /api/level': (board, _, params) => board.level(levelFrom(board, params.get('number')), params.get('name')),
  'GET /api/world': (board, _, params) => board.world(params.get('name')),
  'GET /api/run': (board, _, params) => giveRun(board, params),
  'POST /api/run': enterRun,
};

/** Answers a request for the tables with JSON. */
export async function answerApi(board, request, response) {
  const send = (status, value) => response
    .writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    .end(JSON.stringify(value));
  try {
    const { pathname, searchParams } = new URL(request.url, 'http://game');
    const answer = ANSWERS[`${request.method} ${pathname}`];
    if (!answer) throw new Refusal(404, 'Not here');
    send(200, await answer(board, request, searchParams));
  } catch (error) {
    if (!(error instanceof Refusal)) console.error(error);
    send(error.status ?? 500, { error: error instanceof Refusal ? error.message : 'Something broke' });
  }
}
