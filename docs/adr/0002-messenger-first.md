# ADR-002: Messenger is the first channel, and subscriptions are sold on our website

- **Status:** replaced by [ADR-003](0003-website-first.md)
- **Date:** 21 Dec 2026

## Context
- The product plan chose WhatsApp Flows. Flows work in Meta's preview, but Meta blocks our account from sending them ([finding](../spikes/p1-flow-loop.md)).
- The full five-game trial worked in Messenger on a real phone ([finding](../spikes/p1-messenger.md)). Meta says Messenger is free to use.
- Meta's Developer Policies (5.6.6.c) ban using Messenger "to sell digital goods". The page that rule links to also bans commerce content that promotes buying "digital subscriptions". No exception is given for any country.
- **Meta's pages don't say whether a bot may serve people who subscribed elsewhere.** They also don't say whether a plain link from the chat to our website counts as selling.

## Decision
1. **Go with Messenger.** WhatsApp Flows are dropped for the beta.
2. **The chat never sells.** It has no price, no mention of a subscription, and no link to the website. After 5 free games the bot answers with one neutral line.
3. **Players find the website outside the chat:** through the website field on the Facebook Page, and through our own and our charity partners' channels. Facebook posts invite people to play and don't promote the subscription, because the commerce rule may cover them too.
4. **A one-time code matches the website visitor to the player, before any payment:**
   1. The website creates a random code that works once and expires in 10 minutes.
   2. The visitor taps "Connect Messenger", which opens `m.me/<page>?ref=<code>`. If that fails, they type the code in the chat. Meta says these links aren't guaranteed to work, so the typed code is required, not optional.
   3. The bot links the player to the code and replies only that they are connected.
   4. The website shows the player's display name and asks them to confirm. Only then can they go on to bKash.
5. **Cancelling uses the same step.** The visitor connects Messenger again, then cancels on the website. No password or separate account is needed.

## Consequences
- **Fewer players may subscribe.** Someone who finishes the trial isn't told how to continue. The beta must measure how many go from trial to paid before we spend on growth.
- **Meta could still object.** Ask Meta developer support in writing now. If there is no clear answer when P4 is finished, decide whether to accept the risk before starting P5.3.
- **The way out is a web version of the quiz.** The game engine (P2) must not depend on Messenger, so that a move replaces only P3 and P4.
- **The bot can't always send a reminder.** Free-form messages are allowed only within 24 hours of the player's last message (7 days after a click-to-Messenger ad).
- P5.4 needs a Get Started button and the `messaging_referrals` webhook field, as well as the two fields the spike used.
- Still to test: Bangla on low-end phones (P1.4), the bKash checkout (P1.5, which blocks P5.3) and speed from a hosted server (P1.6).

## Sources
Read on 21 Dec 2026:
- [Developer Policies](https://developers.facebook.com/devpolicy/)
- [Commerce Policies: subscriptions and digital products](https://www.facebook.com/policies_center/commerce/subscriptions_and_digital_products)
- [m.me links](https://developers.facebook.com/docs/messenger-platform/discovery/m-me-links)
- [Referral webhook](https://developers.facebook.com/docs/messenger-platform/reference/webhook-events/messaging_referrals)
