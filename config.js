/* One Up configuration.
 *
 * The leaderboard needs a tiny shared JSON store.  By default the game uses a
 * free, signup-free key/value service; the key below is a public "app key" for
 * this game, so the leaderboard works out of the box with no account for
 * players *or* for you.
 *
 * Want your own store?  Ask https://keyvalue.immanuel.co/api/KeyVal/GetAppKey
 * for a key and paste it here (then change it in GitHub, nothing else).
 *
 * Set appKey to "" to switch the global leaderboard off — the game then keeps
 * scores locally in the browser only.
 */
window.ONEUP_CONFIG = {
  leaderboard: {
    appKey: "a6b0dwwy",
    shards: 6,                     // how many keys one day's scores are split over
    maxPerDay: 90
  },
  repo: "https://github.com/dimkadimon/OneUp"
};
