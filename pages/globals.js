// A stand-in for the one Node global the leaderboard uses.
export const Buffer = {
  concat: (parts) => ({ toString: () => parts.map((part) => new TextDecoder().decode(part)).join('') }),
};
