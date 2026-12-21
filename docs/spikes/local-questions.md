# Can we make quiz questions from each district's news?

**Verdict: yes, but a person must approve every question, and small districts need facts about the district as well as news.**

Tried on 21 December 2026 by hand, with web search and one large and one small district.

## What we saw

| | Chattogram | Meherpur |
|---|---|---|
| Recent news that suits a quiz | Plenty: a trade fair, a new container terminal, port projects | Little: most headlines were meetings, police, politics and aid handouts |
| Pages that opened for automated reading | 1 of 4 | 3 of 4, but one was a list of headlines instead of the article |

- **News sites often can't be read automatically.** Of 8 pages, two refused (error 403), one was missing and one address didn't exist. We don't work around a refusal: we use another source.
- **Sources contradict themselves.** Wikipedia's page on Meherpur gives two different areas for the district, 741.62 and 716.08 km². A question about its area would have had a doubtful answer.
- **News goes stale.** A question about a fair makes little sense a month after it ends.

## Sample questions

Drafts, written from pages we read. The right answer is in bold. A Bangla speaker still has to check them.

| District | Question | Options | Source |
|---|---|---|---|
| Chattogram | ২০২৬ সালের চট্টগ্রাম আন্তর্জাতিক বাণিজ্য মেলা কোথায় বসেছে? | **রেলওয়ে পলোগ্রাউন্ড**, লালদীঘি মাঠ, প্যারেড গ্রাউন্ড, আউটার স্টেডিয়াম | [Chattogram Chamber](http://chittagongchamber.com/public/events/view/32tm-cttgram-antrjatik-banijz-mela-siaitief-2026-er-udwodhn-1796023337) |
| Chattogram | চট্টগ্রাম আন্তর্জাতিক বাণিজ্য মেলা কোন সালে শুরু হয়? | ১৯৭৮, ১৯৮৬, **১৯৯৩**, ২০০১ | Same page |
| Meherpur | মেহেরপুরে কোন জাতের লিচুর চাষ সবচেয়ে বেশি? | বোম্বাই, **মোজাফফর**, চায়না-৩, বেদানা | [BSS](https://www.bssnews.net/special-stories/383758) |
| Meherpur | মেহেরপুর জেলায় কয়টি উপজেলা আছে? | ২টি, **৩টি**, ৫টি, ৭টি | [Wikipedia](https://en.wikipedia.org/wiki/Meherpur_District) |

## If we build this

- **Mix news with lasting facts** (places, food, crops, history), so that a quiet week still fills a pack of 7.
- **Leave out** politics, crime, accidents, deaths, court cases, religion and private people. A wrong question about any of these could hurt someone or get us sued.
- **Write questions in our own words** and link the page where the answer was read. A search result's summary is not a source.
- **Don't make packs for all 64 districts every week.** That is 448 questions to check by hand. Start with the districts that have the most players.

## Not tested

- What automatic generation would cost. These were made by hand.
- Whether players enjoy local questions more than general ones.
- The other 62 districts.
