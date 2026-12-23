/** The three stars of a level, each for one thing done in it. */
export const STARS = ['home', 'berries', 'par'];

/** Which stars a world has earned, {home, berries, par}; none before it is finished. */
export const starsOf = ({ level, finished, eaten, berries, time }) => ({
  home: finished,
  berries: finished && eaten === berries.length,
  par: finished && time <= level.par,
});

export const countStars = (stars = {}) => STARS.filter((name) => stars[name]).length;
