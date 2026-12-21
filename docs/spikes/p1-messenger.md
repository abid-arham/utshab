# P1.8: can the quiz run in Messenger?

**Verdict: yes. The full five-game free trial worked on a real phone, so Messenger is now the first channel.**

Tested 21 December 2026 with a throwaway bot behind a tunnel, a test Facebook Page and one tester. We tried Messenger because Meta blocks our account from sending WhatsApp Flows ([p1-flow-loop.md](p1-flow-loop.md)).

## How it works

- Each question is a normal chat message with four quick-reply buttons.
- The reply to an answer says whether it was right and asks the next question, so a 10-question game is about 11 bot messages.
- Each button carries its game and question number. A tap on an old button, or typed text, repeats the current question instead of being scored.
- After game 5 the bot offers no more games. It answers everything with "আপনার ফ্রি খেলা শেষ। খেলার জন্য ধন্যবাদ!" and never mentions paying.

## What we saw

| Check | Result |
|---|---|
| Games finished | 5 of 5 |
| Answers received | 50 of 50 |
| Failed sends | 0 of 57 |
| Message sent after the trial | Got only the closing line |
| Answer buttons | All four visible without scrolling sideways |
| Time to send a reply | Fastest 0.5 s, slowest 5.2 s, about half under 1.5 s |

The slow replies came from the test computer. Its first DNS server was not answering, which added about 3 s to each new lookup of Meta's address. The times cover the bot's call to Meta, not the player's whole wait, so P1.6 still has to measure speed from a proper server.

## If we build this

- **Create the Utshab Page before real players join.** Messenger gives each player a different ID on each Page, so changing Pages later would lose track of them.
- **Always answer.** Meta requires bots to reply to any input within 30 seconds, so the bot can't go silent after the trial.
- **Store players in the database.** The test bot kept them in memory, so a restart gave everyone five new games.
- **Subscribe twice.** The app's webhook fields and the Page's own subscription are separate settings. With only the first, Meta accepts the webhook but sends no messages.
- **Keep to 13 buttons.** That is Meta's limit per message, so the 64 districts need two steps: division, then district.

## Limits set by Meta

- **Who can play:** only people with a role on the app, until Meta approves it. Meta's overview says a bot for your own Page needs no App Review, but its App Review page says any app used by people without a role does. Plan for the review. The overview also asks for business verification.
- **Selling:** Developer Policies 5.6.6.c says "Don't use Messenger and/or Instagram Messaging features, including messaging and calling, to sell digital goods." Keeping payment out of the chat lowers this risk, but we have not confirmed that it is enough.
- **Cost:** Meta says "The Messenger Platform is free to use", so P1.3's billing question no longer applies.

## Not tested

- More than one player, or several at the same time.
- Low-end phones, and a close check of the Bangla text (P1.4).
- Speed on mobile data from a hosted server (P1.6).
- Forged requests from outside were rejected, but retries and duplicates were checked only against a fake Meta server.

## Sources

- [Messenger Platform overview](https://developers.facebook.com/docs/messenger-platform/overview)
- [Messenger Platform policy](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy)
- [Meta Developer Policies](https://developers.facebook.com/devpolicy/)
