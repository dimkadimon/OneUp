/* One Up configuration.
 *
 * The leaderboard uses two free, signup-free JSON stores at the same time: every
 * score is written to both and the panel shows the union, so one service being
 * down never loses a time.  Both ids below belong to this game; they are public
 * on purpose (players never sign in, and the maintainer needs no account).
 *
 * - appKey: a public key on https://keyvalue.immanuel.co (small sharded values)
 * - restId: an object on https://api.restful-api.dev (one shared JSON document)
 *
 * Want your own stores?  Get a key from
 * https://keyvalue.immanuel.co/api/KeyVal/GetAppKey and create an object with
 * `curl -X POST https://api.restful-api.dev/objects -H 'Content-Type:
 * application/json' -d '{"name":"oneup","data":{"days":{}}}'`, then paste both
 * here.  Set either entry to "" to switch that store off; set both to "" to keep
 * scores on the device only.
 */
window.ONEUP_CONFIG = {
  leaderboard: {
    // Two independent free stores are used at once: scores are written to both
    // and the leaderboard shows the union, so one service being down never
    // loses a time.  Set an entry to "" to switch that store off.
    appKey: "a6b0dwwy",            // https://keyvalue.immanuel.co (sharded keys)
    restId: "ff808181a2289a8e01a29b3f08132460",  // https://api.restful-api.dev object
    shards: 6,                     // how many keys one day's scores are split over
    maxPerDay: 90
  },
  repo: "https://github.com/dimkadimon/OneUp",
  site: "https://dimkadimon.github.io/OneUp/"   // used by the share button
};
