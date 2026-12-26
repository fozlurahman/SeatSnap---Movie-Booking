<p align="center">
  <img src="docs/images/seatsnap2.svg" width="100%" alt="SeatSnap for Browsers. Nine friends sit in a block of seven and a pair in the row behind." />
</p>

<h1 align="center">SeatSnap</h1>

<p align="center">
  <strong>Choose where your group would sit. Save the plan for the next show.</strong><br />
  A manually started browser extension for <a href="https://starcineplex.com/">Star Cineplex Bangladesh</a>.
</p>

<p align="center">
  <code>v1.8.2</code> &nbsp; <code>All Browsers</code> &nbsp; <code>Manifest V3</code> &nbsp; <code>1–10 tickets</code>
</p>

<p align="center">
  <a href="#installation">Install</a> &nbsp;·&nbsp;
  <a href="#first-booking">First booking</a> &nbsp;·&nbsp;
  <a href="#seat-templates">Templates</a> &nbsp;·&nbsp;
  <a href="#group-seating">Group seating</a> &nbsp;·&nbsp;
  <a href="#troubleshooting">Troubleshooting</a> &nbsp;·&nbsp;
  <a href="#development">Development</a>
</p>

Imagine booking for nine friends. You would happily take seats in the middle of rows G or H, but you want everyone to have someone beside them. Mark those seats once, save them as **Center rows**, and pick that template whenever you return to the same hall. SeatSnap can choose seven seats together and a pair behind them. If the only option leaves someone alone, it asks first.

> [!IMPORTANT]
> **You start each attempt. SeatSnap stops at checkout.** Review your order, continue to payment and pay on the cinema website yourself. Saving a template never holds seats. SeatSnap does not watch for ticket releases or keep checking for openings.

## Installation

Use a desktop browser or newer and the English version of [Star Cineplex](https://starcineplex.com/). The extension runs directly from its source folder. No build tools, API keys or developer account are needed.

1. On GitHub, choose **Code → Download ZIP** and extract the archive to a permanent folder. You can also clone the repository.
2. Open `browser://extensions` in browser and enable **Developer mode**.
3. Click **Load unpacked**. Select the folder containing [manifest.json](manifest.json), [popup.html](popup.html) and [worker.js](worker.js).
4. Open browser’s **Extensions** menu, pin **SeatSnap** and click its icon. The side panel opens beside your current tab.
5. Reload any Star Cineplex tabs that were already open. Open the panel and check that the branch and movie lists load.

<details>
<summary><strong>Upgrading from StarSeat or an earlier SeatSnap version</strong></summary>

Finish any pending checkout first. Keep the same browser's profile and the same unpacked extension folder, even if that folder still has the old name. Copy the new files into it, open `browser://extensions` and click **Reload** on the existing extension. Refresh open cinema tabs and reopen the side panel.

Browsers associates local data with the installed extension. Loading a second copy from a different path can give it separate storage. Removing the original installation can erase its templates. Older templates with multiple priority colors are read as a single set of marked seats.

</details>

## First booking

<table>
<tr>
<td width="38%" valign="top">
<img src="docs/images/side-panel.png" width="100%" alt="SeatSnap panel with nine tickets, Hall 3, Center rows selected and Back rows enabled as backup number two." />
</td>
<td valign="top">

### 1 · Pick a show

Choose **Cinema branch**, **Running movie**, **Date**, **Tickets** and **Showtime &amp; hall**. Times are in Dhaka time (UTC+6). Check the hall and format, especially when a movie has several screenings at the same time.

### 2 · Set your seating area

Click **+ New template**, mark acceptable seats and save. Already have a template? Select it from **Seat template** and verify the show details. You can close the editor without closing the side panel.

### 3 · Choose backups

Check any compatible backup templates in the order you want them tried. In this example, **Center rows** is first, **Back rows** is second and **Front section** stays unused.

### 4 · Start when ready

Click **Start Booking** once. Keep the side panel open for progress and permission requests. Complete sign-in or verification on the site if prompted. Use **Stop** to interrupt an active attempt.

</td>
</tr>
</table>

*The screenshots in this guide show the extension with simulated listings, layouts and availability. They do not represent a current show or reservation.*

### How current is the schedule?

Opening the panel can reuse a schedule fetched within the last five minutes. When the cache is older, SeatSnap can display it while requesting an update. **Refresh** requests a new schedule immediately. The five-minute cache has no automatic refresh timer.

If the cinema just added a hall, click **All halls** to remove any template filter, then **Refresh**. New shows appear when the public listings include them. Sold-out and counter-only showtimes are disabled. The schedule is a snapshot, so a selectable time cannot guarantee enough adjacent seats.

## Seat templates

A template is a named set of seats you would accept in one branch, hall and layout. The **ticket count** controls how many to select. For example, marking 16 seats for nine tickets gives SeatSnap room to compare several groups.

[![Seat editor with seats G7 through G14 and H7 through H14 marked in green, for a party of nine.](docs/images/seat-editor.png)](docs/images/seat-editor.png)

*The screen is at the top. Green marks show acceptable seats. Stripes show seats that were unavailable when the preview loaded. Click the image for the full-size editor.*

### Create and edit

| Control | What it does |
| --- | --- |
| **Mark seats** | Click one seat or drag over a rectangle. Click a marked seat again to remove it. |
| **Erase** | Drag across marks you want to remove. |
| **Undo** / **Clear all** | Reverse an edit or clear the marks in the current draft. |
| **Template name** | Enter a name up to 40 characters. Names must be unique within that layout, ignoring case. |
| **Save template** | Save the current marks. Keeping an existing name updates that set. Changing its name creates a separate set. |
| **Save as new template** | Give a copy of the current selection a new name and keep the original. |
| **Close editor** | Return to the browser. Save first if you want to keep your edits. |

The side panel’s **Save template** button saves the matching editor in the active tab. Without an active editor, it opens a new one. A template needs at least one mark to save. At least one enabled set must contain enough marks for the whole party before you start.

> [!TIP]
> Mark striped seats if you would accept them at another screening. The preview is useful for planning. SeatSnap checks the actual show’s seat map again when you start and skips unavailable seats.

### Switch halls or reuse a template

- **Same hall, different day.** Select a saved set from **Seat template**. The schedule narrows to that hall and layout. A single matching open time for the current movie and date can be selected automatically. Confirm the details before starting.
- **Different hall.** Pick another saved set under its branch and hall, or click **All halls** to browse the full schedule. Multiple sets can coexist in one hall.
- **Identical layouts.** After choosing a show, look for **Matching layouts · select to copy**. A copy maps seat labels to the destination’s seat IDs. SeatSnap checks row order, coordinates, widths, orientation, aisles, sections and accessibility information. Unverified layouts are excluded from copying.
- **Delete a set.** Choose it in the panel, click **Delete**, verify the hall and name, then choose **Delete template**. This permanently removes it from that hall and its backup lists. Independent copies stay available.

### Backup order

Backups are optional and remembered separately for each primary template. Check them in order and use the numbered badges to verify the sequence. Uncheck and recheck a set to move it to the end.

Each template must fit the **entire party**. SeatSnap never combines five marks from one set with four from another, switches to another screening, or expands beyond your enabled sets. If a split in the primary template gives everyone a neighbor, it takes priority over a single row in a backup.

## Group seating

For parties of two or more, each person should have at least one member of the group directly beside them. Someone sitting in the row behind does not count as a neighbor. Booking one ticket works normally.

| Tickets | Can proceed automatically | Needs permission |
| ---: | --- | --- |
| 9 | 9 together, 7 + 2, 6 + 3 or 5 + 4 | 8 + 1 |
| 6 | 6 together, 4 + 2, 3 + 3 or 2 + 2 + 2 | 5 + 1 |
| 5 | 5 together or 3 + 2 | 4 + 1 |
| 3 | 3 together | 2 + 1 |
| 2 | A pair | 1 + 1 |

These examples illustrate the companion rule. The available blocks and their physical alignment determine the actual choice.

### How a group is chosen

1. **Verify the layout.** Match the show and saved seat signature. Keep only marked, available seats with usable coordinates and a readable positive price. Skip disabled, linked, wheelchair and previously rejected seats.
2. **Find uninterrupted blocks.** Adjacent seats must have consecutive seat numbers, consecutive grid columns and normal horizontal spacing. Gaps and detected aisles break a block.
3. **Try one row first.** When several complete blocks fit, favor seats near the average seat number of the marked area.
4. **Compare neighboring rows.** Consider one continuous block per row, without skipping a row on the map. Minimize isolated people first, then the number of rows, the distance between successive block centers and the distance from the marked center.
5. **Check backups before asking.** The first enabled template that seats everyone with a companion wins. If every feasible arrangement isolates someone, propose the option with the fewest isolated people. Template order breaks a tie between sets.
6. **Stop if nothing fits.** The attempt ends when there is no complete group. It does not wait for other customers to release seats.

### When someone would sit alone

<p align="center">
  <img src="docs/images/split-approval.png" width="412" alt="Permission dialog for G10, G11 and H10. H10 would sit alone. The choices are Stop booking and Allow this split once." />
</p>

The dialog identifies the proposed seats and lists who would sit alone **before selecting that group**. Choose **Allow this split once** to approve that exact arrangement. Choose **Stop booking** or press **Esc** to decline.

SeatSnap checks the proposal again after approval. If the proposed seats or prices change, the attempt stops for review. A later conflict that requires a different isolated seat needs fresh approval. The template never stores consent.

## From sign-in to checkout

| Stage | What to expect |
| --- | --- |
| Session | SeatSnap uses the existing Chrome session. On a matching seat page it checks the site’s session flags. Otherwise it checks the cinema’s tickets page and can redirect you to sign in. |
| Navigation | A matching open seat map can be used directly. From Showtimes, SeatSnap matches the show ID, branch, movie, date and time. A mismatched open seat page stops the attempt. |
| Queue or verification | Complete the site’s required steps manually. SeatSnap waits for supported verification screens to clear and respects closed sales and access restrictions. |
| Seat conflict | A confirmed rejection or visibly lost seat can trigger another choice. SeatSnap excludes the lost seat and attempts to clear its partial selection. Three group attempts are allowed in total. |
| Price check | SeatSnap compares the selected seat IDs, count and individual prices with the displayed checkout total. An unexpected total or selection stops automation. |
| Checkout | Review the cinema, show, seats, fees and final amount. Proceed to payment and complete it yourself. The panel’s **I reached the payment page** button is a manual acknowledgement. |

> [!WARNING]
> There is no maximum price or category filter. Mark only seats you are willing to pay for. The price check only verifies that the displayed amounts agree. SeatSnap never enters a PIN, OTP or payment details, and it never submits a payment.

An attempt has a ten-minute limit. The cinema’s own hold or session timer can expire sooner. **Stop** interrupts further automation. It cannot cancel a request already sent or guarantee that the site releases a hold.

### Preventing duplicate bookings

SeatSnap blocks another start while an attempt is active or a checkout is unresolved in the current Chrome session. Check the booking tab and **My tickets** before using **I checked my booking · clear checkout lock**. Clearing the lock only resets SeatSnap’s local state. It does not cancel, refund or confirm a cinema order.

## Privacy and permissions

| Access or storage | Purpose |
| --- | --- |
| `sidePanel` | Keep the booking controls available while you browse or edit seats. |
| `storage` → `chrome.storage.local` | Save show preferences, ticket count, hall templates, marked seat IDs, layout information and backup order in the current profile. |
| `storage` → `chrome.storage.session` | Keep the schedule cache, editor context, active attempt and checkout lock across page navigations during the browser session. |
| `https://starcineplex.com/*` | Match show pages, check the existing session, read the seat grid and operate the site’s booking controls after Start Booking. |
| `https://api.kichole.com/*` | Fetch public venues, films, halls, showtimes and seat-layout snapshots without cookies for these requests. |

The editor requests a layout when opened. The panel can request one to compare layouts. These reads do not place holds. The extension has no recurring availability checks, automatic booking trigger or payment automation. It does not read login form values or save passwords, OTPs or payment credentials. Templates stay in the current Chrome profile and do not sync across devices.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| The panel is empty or the schedule is unavailable | Verify site access in Chrome’s extension settings and click **Refresh**. Check whether the cinema is reachable and follow any restrictions it displays. |
| A movie, hall or date is missing | Click **All halls**, refresh the schedule and reselect the branch. Check the cinema’s public listings and online sales cutoff. |
| A template seems to have disappeared | Check the Chrome profile and unpacked folder. Look under the original branch and hall. A changed layout may require review in **Edit template**. |
| The show or layout does not match | Use the English site, confirm the exact hall and time, and open the matching show. Review the seat map before saving new marks. |
| Enough seats look free, but no group fits | Check for gaps, aisles, unmarked seats or skipped rows. Mark a larger continuous area or enable another complete template. |
| SeatSnap is waiting for permission | Reopen the side panel. Check the isolated seat labels and approve once or stop. |
| Login or verification is stuck | Complete the step on the cinema site. If the attempt expires, check for existing holds before starting again. |
| Checkout total changed or the button is locked | Review the actual order, payment status and **My tickets**. Only clear a pending lock after checking the outcome. |

## Development

SeatSnap uses plain JavaScript, HTML and CSS. Chrome loads the files directly. Node.js and Playwright are used only for development tests.

| Source | Responsibility |
| --- | --- |
| [manifest.json](manifest.json) | Extension metadata, permissions, content script order and side panel registration |
| [popup.html](popup.html) · [popup.js](popup.js) · [popup.css](popup.css) | Preferences, template library, progress, permissions and checkout controls |
| [schedule.js](schedule.js) | Public show listings, Dhaka times, hall filters and cache |
| [editor.html](editor.html) · [editor.js](editor.js) · [editor.css](editor.css) | Interactive hall map, marking tools and template editing |
| [templates.js](templates.js) | Storage keys, layout comparison, seat ID remapping and deletion |
| [rank.js](rank.js) | Continuous blocks, dynamic programming across neighboring rows and backup selection |
| [worker.js](worker.js) | Serialized commands, session state, tab lifecycle and checkout lock |
| [booking.js](booking.js) | Page matching, event-driven waits, selection, verification, conflict handling and checkout handoff |
| [tests/](tests/) | Simulated layouts, unit tests and isolated Chromium scenarios |

### Run the tests

Use Node.js 20 or newer. From the directory containing `manifest.json`, run the seat-selection tests with Node’s built-in runner.

```sh
node --test tests/rank.test.js tests/custom.test.js
```

For the browser suite, use a separate working copy so development dependencies stay outside the folder you distribute.

```sh
npm install --no-save --package-lock=false playwright-core@1.66.1
npx playwright-core install chromium
node tests/browser.cjs
```

The browser suite loads the extension in an isolated Chromium profile and simulates website responses. It covers login, conflicts, stopping, price mismatches, checkout locking, saving and switching templates across three halls, restarting the browser, copying compatible layouts and accepting or declining an isolated seat.

**Verification scope.** The 1.8.2 build passed 19 seat-selection tests and the simulated browser suite. These tests do not establish that every live hall, queue, checkout or payment flow works. The cinema can change its markup, availability and booking rules independently.

### Reporting issues

Include the Chrome and SeatSnap versions, the step that failed, the exact status message and the expected outcome. For seating problems, include the party size, marked seat labels, enabled backup order and a redacted layout. Remove names, account details, booking references, tokens, QR codes and payment information before sharing screenshots.

---

<p align="center"><strong>SeatSnap</strong> · Independent project for Star Cineplex visitors<br />
<sub>Use the service in accordance with the cinema’s terms and booking limits. Availability and order confirmation are controlled by the cinema.</sub></p>

