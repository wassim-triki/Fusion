# Ground rules for the demo video

Asked by the user on 2026-12-24 at night, so nobody wakes up to "a horrendous piece of video". Built from their notes on parts 1 and 2 (quotes are theirs) and from what good demo videos do (sources at the end). Numbers marked * are our own rule of thumb.

## Since 2026-12-25, for everything after chapters 1 and 2: these come first
The user on the cut version: "constante zoomins and pannign and constant cutoffs". On the long version after it: "day long pauses... and too much fkn fading man", "you think that showking karim opening his drop down and opening his profile a poitn for optimization, wher in realy it barely costs any time, whiel privifding context to how he got there". So, until Core HR is agreed (Performance waits for that):
- **Whole screen, no camera.** Section 4 and "nothing stands still for more than 2 s" (section 3) wait for the polish.
- **Show how we got there.** Every page is opened on screen, by the menu, link or sidebar click that opens it. Never start on a page or a panel that opened by itself. Never save time on navigation; save it on waiting.
- **No fades.** A click holds, then a hard cut to the page once it is whole. The cut hides loading, never a step.
- **Short rests:** about 1 s to read a small change, 1.5 to 2 s for a result. Nobody pauses the film to talk; rests can be made longer in the edit (`edit.json`).
- **Slower, since 2026-12-26.** The user on Performance take one: "feels too rushed, skipping over or brushing over things way too quick... not everything deserves to be skipped buddy". This replaces "Short rests". Each scene names the moment to understand and holds it 3 to 5 s; a new page 2 to 3 s; a choice or a finished text about 1.5 s before the cursor leaves. Quick only: typing, page loads, travel. On a recorded take: `pace.cjs`, then `edit.json`.
- **Fusion working is part of the story.** Ask Fusion thinking, ideas being looked for, a launch counting up: shown as long as they really take. Only an empty loading page is cut.
- **Do the thing, all of it.** Problems are fixed one by one, in the screen's own order; a choice shows its options; a setting is changed, not only looked at (the map says which).
- **Order of the setup:** import, then roles and settings, then back to Home, then the invitations as their own step, then the person who receives one.
- Full-screen words only for a jump in time or another person, first names only.
- Scenes: `slices/core-1.cjs` (import to Karim) and `slices/core-2.cjs` (the promotion), helpers in `kit.cjs`. Slices 3 to 5 and `long.cjs` are the older versions. Chapters 1 and 2 are not touched.
- To the user, say chapters by name (the promotion, the goals), not "part 5".

## What we make
A fast demo of everything Fusion does, told as the map's story: one company, its first year. About 6 minutes, planned up to 7, because "cutting out is easier than adding".
**For the viewer: less confusion, less boredom, less waiting. More understanding, more focus on the right thing, more curiosity, and small rewards on the way.** When two rules clash, the one that helps the viewer understand wins, then the one that keeps it moving.

## 1. Every scene has one point
Before filming, each scene gets a card of five lines. No card, no filming.
- **Point:** the one sentence the viewer should be able to say afterwards ("Fusion read her messy file by itself").
- **Proof:** what on screen shows it. Often not the button: the result, the name, the number that changed.
- **Eyes:** where they should be at the start, in the middle, at the end.
- **Size:** big, medium or glimpse (below).
- **Leads to:** the question it leaves open, which the next scene answers.

A step that serves no point is cut or done off camera. The film must say what the script meant: if the stills alone tell another story, the scene is wrong even when every click worked.

## 2. Time goes where the value is
| Size | Seconds* | For | Examples |
|---|---|---|---|
| Big | 8 to 14 | what only Fusion does, or the turn of the story | the file becoming a company, the change approved on the chart, ratings checked fairly, her result |
| Medium | 4 to 7 | needed to follow the story | an invitation, a plan sent, a review written |
| Glimpse | 1.5 to 3 | shows it exists; several in a row, same rhythm | languages, dark mode, settings, reports |

- Two big scenes never follow each other without something light between. At most three big ones per chapter.
- All the features are shown, but few are explained. A feature nobody would miss is a glimpse, or out.
- Forms, typing, sign-ins and lists never get big time.

## 3. Pace: never lost, never bored
- **Nothing stands still for more than 2 s** (user). Something with a purpose moves: the app, the cursor on its way, or a very slow push of the camera towards the point. Never motion only to fill time.
- That slow push is how the user gets room to talk: "I'd have to pause the video constantly in order to speak over it" must not come back.
- **Too fast** is when the result can't be noticed. A result stays readable for at least 1 s after it lands, and words that must be read get about 1 s per three words*.
- **Too slow** is when the viewer already understood. Move on as soon as the point is made.
- Order in every scene: where we are (1 to 2 s), what she does, what it changed. Never skip the third.
- Typing, tabs and tours are quick. Waiting is shown for real for a moment, then shortened. No rest on an email or a greeting.
- Vary the rhythm: quick steps, then a slower moment that matters.

## 4. The camera
In plain words: the camera moves only to help find or read something, and the viewer always knows which part of the app they are in.
- **Frame the action and its result together**, not the cursor. If they are too far apart, go to the result right after the click.
- **Whole page first, then closer.** The close view keeps a title, name or shape seen just before.
- **One thing moves at a time.** The camera and the cursor don't travel together, and the camera doesn't follow small cursor moves.
- One zoom for steps that sit close to each other, instead of in and out for each. No zoom inside a zoom. No zoom if it was already readable.
- The point sits near the middle, vertically too, with room for whatever will open. Leave the sidebar out unless it is the point.
- Pans at "a normal pace, not very slow, not too fast"; scrolls a bit slower. All moves start and stop softly.
- Typing: closer after the first letters, back out just before the click.

## 5. Nothing in the way
- The cursor rests beside what we read, never on it. It leaves when it isn't needed and never wanders.
- No tooltip, message, open menu, help button, scroll bar or development mark over the point.
- Nothing important cut by the edge. Key words readable when the film plays in a small window.
- One bright or moving thing at a time. If two compete, wait for one or crop it out.

## 6. Clicks
- Important clicks are "slow and focused": the cursor arrives, a short rest (about 0.4 s*), click, and we see what it did.
- No useless click: not on what is already open, not one that shows nothing. No going down and back up a page: cut instead.
- One example is shown, the others are done off camera.

## 7. Cuts
- After a cut, the thing to look at is near where the eyes already were, or the new page gets its moment.
- Cut on a movement or a result, not in the middle of reading.
- Clean cut or soft dissolve only. No flicker, no page shown twice. Title cards between chapters say the time jump ("Three weeks later").
- Each scene starts and ends clean with a spare second kept in the recording, so it can be removed or stretched without filming again.

## 8. Curiosity and reward
- A result early in each chapter, the how after it. Setting up is never the opening.
- Each big scene has one payoff worth watching: the whole company appearing, bubbles filling, a card joining the chart. Give it room and end on it, not after it.
- The thread is people, not menus: Nadia Ferjani, the administrator, Karim Belhadj, the manager, Yasmine Hamdi, the employee, and Yasmine's one goal through the year.
- A chapter ends on something finished, and on a reason to see the next.

## 9. Fixed choices
Light from part 2 on. English. Real names. The map is inspiration, "not as rigid to it when we don't have to". Anything ugly or broken in Fusion is reported with a picture, not hidden and not fixed without asking. Parts 1 and 2 stay as they are until the final polish.

## Before the user sees a part
**Measured on the film:** no more than 2 s without movement; each scene within a quarter of its plan; every "proof" fully inside the picture, not under the cursor, and there for at least 1 s; camera and cursor not travelling together.
**Looked at, one picture per half second:**
1. Hide the plan. From the pictures only, write what each scene says in one sentence. Compare with its Point. Different means the scene fails.
2. For each picture: what draws the eye first? Is it what the card says?
3. Where would a jury member ask "what happened?" (too fast) or "and?" (too slow)?
4. Anything on screen that shouldn't be: error, loading page, wrong company or person, test-looking name, "1 Issue".
5. Which 10% would be cut first? If nobody would miss it, cut it now.

A scene that fails is redone alone when it can be, otherwise the take, if that is allowed. If it still fails, the film is delivered named `draft`, with what is wrong and at which second. Never call a draft finished. What pictures can't show (flicker, rhythm) is said to be unchecked.

## Where it comes from
- Frame the action and its result, keep a landmark, don't make people chase cursor and camera: [How to zoom into product UI without losing context](https://open-design.ai/blog/product-demo-zoom-effects/).
- The real product within seconds, quick cuts at the start, one narrow example instead of claims: [20 best product demo videos, an editor's breakdown](https://vidpros.com/best-product-demo-videos/).
- Result first, then as few clicks as possible: Peter Cohan, *Great Demo!* ([summary](https://www.reprise.com/resources/blog/peter-cohan-on-how-to-get-the-end-result-in-a-software-demo), read as a search extract).
- Cut what doesn't serve the point, point at what matters, work in short pieces: [Brame, Effective educational videos](https://pmc.ncbi.nlm.nih.gov/articles/PMC5132380) (search extract).
- 1 to 5 minutes suits a product overview, attention falls with length: [Wistia](https://wistia.com/blog/optimal-video-length) (search extract). Ours is longer because the user talks over it for a jury, so the main thing comes early.
- Keep the eyes in the same place across a cut: [Murch's rule of six and eye trace](https://artlist.io/blog/eye-trace-and-rule-of-six-editing/) (search extract).
