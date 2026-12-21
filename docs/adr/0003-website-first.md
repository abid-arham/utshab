# ADR-003: Players play on our website, and get questions about their own district

- **Status:** proposed; accepted when this is merged
- **Date:** 21 Dec 2026
- **Replaces:** [ADR-002](0002-messenger-first.md)

## Context
- **A Messenger bot can't serve the public yet.** Meta passes on messages only from people with a role on the app until the business is verified and the app is reviewed. We saw this ourselves: a new person wrote to the Page and the message never reached us.
- **Messenger reminders need the same approval,** and Meta limits what may be sent more than 24 hours after a player's last message.
- **A website needs no approval from Meta.** ADR-002 named it as the way out and kept the game engine free of Messenger, so only the screens are new.
- We want questions about the player's own district, including its news. A [trial](../spikes/local-questions.md) shows this works if a person checks every question.

## Decision

### The website
1. **The quiz moves to our website.** The Messenger bot stays in the code, switched off, and gets no new work.
2. **`apps/api` serves plain HTML pages.** An answer is a form post and the next question is a new page. There is no separate front-end app. This loads fast on cheap phones and works in Facebook's in-app browser.
3. **People play before signing in.** A secure cookie remembers them. Signing in with Google keeps their stars if they change phones.
4. **Google sign-in must happen in a real browser.** Google blocks it inside in-app browsers, where links from Facebook usually open. A one-time link has to carry the player, and the stars they have earned, over to Chrome.
5. **Reminders are browser notifications** that the player turns on, plus a nightly post made by hand on the Page and Channel. Neither needs Meta's approval. On iPhones, notifications work only after the site is added to the Home Screen.
6. **There is no limit of 5 free games until people can subscribe.** Stopping players with no way to continue would only lose them. The website, unlike the chat, may state the price openly.

### Questions about the player's district
7. **The nightly show stays the same for everyone,** so the national and district rankings compare like with like.
8. **A local pack is an extra practice pack** of 7 questions, offered only to players in that district. It mixes recent news with lasting facts and closes after 7 days.
9. **A computer drafts, a person approves.** Drafts go through the existing sheet and import. Nothing reaches players until someone has opened the source and marked the question `reviewed`.
10. **Banned subjects:** politics, crime, accidents, deaths, court cases, religion and private people.
11. **Begin with the districts that have the most players.** Everyone else sees the general packs.

### Fair rankings
12. **The league and ranks count only nightly-show stars, from players who have signed in.** Otherwise a district with more local packs has an advantage, and one person could learn the answers in one browser and replay in another. Practice stars still count towards a player's own total.

## Consequences
- Meta business verification, App Review and the digital-goods question no longer block the launch.
- **bKash is still needed to charge people,** and hosting and a domain are needed to launch at all.
- We lose the chat habit: players must come back to a website, so P9 must measure how many return the next day.
- Checking local questions is steady weekly work for a person. The number of districts can only grow as fast as that person can check.
- `players` can no longer require a Messenger ID.

## Sources
- [Meta access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels)
- [Messenger Platform overview](https://developers.facebook.com/documentation/business-messaging/messenger-platform/overview)
- [Google blocks sign-in inside embedded browsers](https://developers.googleblog.com/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/)
