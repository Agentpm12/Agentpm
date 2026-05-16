# Launch checklist

When you're ready to go public:

1. [ ] Domain registered and DNS pointed at the public instance
       (`skillpack.dev` recommended; `.sh` is fine too)
2. [ ] Public registry deployed (Fly.io or Hetzner — see [`deploy/`](../../deploy/))
       and `curl https://skillpack.dev/v1/health` returns ok
3. [ ] Seed registry has 20+ skills published — run `pnpm seed`
       against the public instance after deploy
4. [ ] CI is green on `main`
5. [ ] README badges added (build status, license, latest commit)
6. [ ] [`docs/good-first-issues.md`](../good-first-issues.md) opened as
       10 individual issues on GitHub, all labeled `good first issue`

## Drafts in this directory

| File                       | Where to post                          |
| -------------------------- | -------------------------------------- |
| [`hn-show-hn.md`](hn-show-hn.md)             | https://news.ycombinator.com/submit    |
| [`x-thread.md`](x-thread.md)                 | X (Twitter)                            |
| [`devto-article.md`](devto-article.md)       | https://dev.to/new (or hashnode)       |
| [`reddit-r-localllama.md`](reddit-r-localllama.md) | r/LocalLLaMA, r/selfhosted       |

## Posting order

Stagger over 3–5 days. The reason: each platform's bots and humans
notice when something is everywhere at once and assume it's astroturf.

| Day | Platform                      |
| --- | ----------------------------- |
| Tue | dev.to (gets indexed slowly)  |
| Wed | Hacker News (peak window: 9–11am ET) |
| Thu | X thread + Reddit r/LocalLLaMA |
| Fri | Reddit r/selfhosted (variant of LocalLLaMA post) |

Skip Mondays (HN front page is saturated) and weekends (low traffic +
low-quality engagement).

## What to do once the post is up

- Be in the comments for at least 4 hours. The first 30 minutes shape
  the ranking; visible responsiveness compounds.
- Don't ask for upvotes. Don't tell friends to comment. Both are
  detectable and tank submissions.
- If someone files an issue or PR off the back of a launch post, ship
  a response within 24 hours. New contributors who don't get a reply
  in the first day usually never return.

## After launch

Within the first week:

- [ ] Add the launch URLs to the README ("As seen on HN, dev.to, …")
- [ ] Open a GitHub Discussion called "Launch retrospective — what
      surprised us" with a 200-word writeup; signals that the project
      is alive
- [ ] Submit to [awesome-hermes-agent](https://github.com/hermes-agent/awesome-hermes-agent)
      and equivalent lists for OpenClaw / OpenHuman
- [ ] Submit to Clarvia for AEO scoring (per the roadmap)
- [ ] Watch GitHub stars over the next 14 days — if it climbs without
      you posting anywhere new, Phase 4 succeeded
