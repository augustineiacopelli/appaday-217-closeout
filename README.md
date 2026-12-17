# Closeout | AppADay 217

Log every asset in a facility that is being vacated, mostly from AI room photos, then print signed transfer lists, a Property Control style disposal list, room inventories and Code 128 barcode labels. Built for closing out the WSU Old Town academic facility, but generic: any facility, any disposition list.

Live: https://augustineiacopelli.github.io/appaday-217-closeout/
Portfolio: https://augustineiacopelli.github.io/appaday/

## Quick start

1. Open the app, enter your initials (2 or 3 letters; they start every item ID you create, such as AI-0042).
2. Create a project: name, facility, department, closeout date, destinations (for example Rhatigan Student Center 201, Facilities warehouse), and the disposition list (WSU preset by default, or generic).
3. Rooms tab: paste your rooms, one per line. Use `Building | Room` on a line to set its building, or pick a building for the whole paste.
4. Open a room and tap **Capture room (AI)**. Take or choose 1 to 6 photos that together show the room, add a hint if useful, and tap Analyze.
5. Review tab: uncertain fields are tinted amber with Claude's confidence. Fix or Confirm each one; Confirm all (or Enter on a desktop) moves to the next item. Merge handles duplicates.
6. Print tab: choose a report and filters, then Print or save as PDF.

Getting around: the section tabs (Dashboard, Rooms, Review, Items, Print) sit at the top, under the project picker, so they stay on screen on every iPhone. The Rooms tab always opens the full room list, from any tab. Inside a room, **All rooms** goes back to the list, the room picker jumps straight to another room, and the arrows step to the previous or next room. Tapping the Closeout name returns to the Dashboard.

On iPhone and iPad, forms such as the item editor open as their own full page instead of a floating layer, with Close and Cancel to go back. That keeps the field you tap visible above the keyboard. Tapping the blank area below a form does not close it there, so a stray tap cannot throw away edits.

Items can also be added by hand (Add item) or by scanning an existing tag. Every feature except AI capture works without an API key.

## What is tracked

Project, building, room, item. Each item has an item ID (printed on its label), property tag, serial, description, make, model, category, quantity, condition, disposition, destination, Data Erased (Y, N, not applicable, needed), technician, TDX ticket, original cost, notes, photos, status (Logged, Reviewed, Tagged, Moved, Verified), and who logged it and when. Identical interchangeable things such as classroom chairs are one line with a quantity.

The Items tab searches tag, serial, ID, description, make, model and notes, filters by room, disposition, destination, status, category, review state and logger, and bulk edits a selection (disposition, destination, status, condition, room, Data Erased) or prints its labels. Lists render 100 at a time with Load more, so thousands of lines stay quick.

## AI room capture

Claude (vision) lists each distinct asset with a per-field confidence. Fields under 75 percent confidence, blank expected fields (description; make and model for IT gear; tag for equipment that usually carries one) and every AI disposition land in the Review queue. Computers, monitors, printers and other IT gear are flagged Data Erased: needed, and with the WSU preset a note suggests E e-Cycle or R Redistribute. Photos are downscaled to 1568 px and sent four per request; a fifth or sixth photo goes in a second request that is told what was already found. Each capture is kept on the device so you can re-run it, or open a photo, drag a box around one object, and have Claude identify just that.

What it needs: an Anthropic API key on each phone that captures, entered in Settings through the AppADay key ring. For coworkers, create a key just for this closeout, have them choose **This app only**, and revoke the key when the closeout is finished. The model comes from the portfolio's models.js (Settings offers the standard or sharpest tier).

## Barcodes

**Scanning.** The header Scan button (and Scan beside the tag field) opens the camera. Chrome on Android and desktop use the built-in BarcodeDetector. iPhone Safari has no built-in reader, so the app loads the zxing-wasm library (version 3.1.8, reader build, from jsDelivr) only at that moment; it is the one outside library in the app. Code 128, Code 39, QR and EAN-13 are read. A typed-entry box is always there. A read looks up item ID, then tag, then serial; if nothing matches you can create an item with that tag in any room.

**Labels.** Every item gets a Code 128 label made by code inside the app (no library), with the barcode, item ID, tag, a short description and the room. Sheets: Avery 5160 (30 per sheet, default), 5163 (10 per sheet) and 5167 (80 per sheet, barcode and ID only). Start at lets you use the rest of a partly used sheet. After printing, the app offers to mark those items Tagged.

Printing tips: print at 100 percent (Actual size, not Fit to page), turn off headers and footers, Letter paper. Print one sheet on plain paper first and hold it over a label sheet to check alignment.

## Reports (Print tab)

1. **Transfer List**, grouped by destination (Return to department grouped by department), with Received by and receiving department signature lines per destination.
2. **Disposal List**, a close mirror of the WSU Property Control Disposal Form: 13 lines per page grouped by disposition code, the physical plant question, Property Number (serial if no property number), Item to be Disposed, Data Erased Y/N, Comments (Auction or Sold for P and F), the shaded Original Cost and Disposition columns (blank unless you choose to fill them), the footer with your name, extension, email and department, the department head line, the Computer Data and Program Removal Acknowledgment with technician, date and TDX ticket, and the code key. No WSU logo; exact form fill is a later upgrade.
3. **Room Inventory**, room by room with photos (full photos only from the device that took them, thumbnails elsewhere).
4. **Needs Review**, the flagged fields for a clipboard walk-through.
5. **Barcode labels.**

**Export CSV** writes every item in the current filter with room, building, destination and disposition labels. Photos, thumbnails and confidence scores are left out. Cells that start with =, +, - or @ are neutralized so spreadsheets do not run them as formulas.

## Team sync

Closeout uses the shared AppADay Sync backend (the Apps Script web app first set up for app 163). The whole ledger syncs as one file, `appaday-217-sync.json`, in the AppADay Sync folder of the owner's Drive. Each device pulls, merges record by record (newest edit wins, deletes win ties, deleted records are purged after 90 days) and pushes, retrying on conflicts. It syncs on load, 4 seconds after an edit, when the app comes back to the screen, on Sync now, and checks for changes every 30 seconds while open. The dot in the header is green when synced, amber with changes waiting, red on an error (tap it for the message).

### Upgrade the backend once (per-app passphrase)

The backend file in this repo, `AppsScript-Code.gs`, adds two backward-compatible features: a passphrase that works for one app only, so coworkers can sync Closeout without reaching your other apps, and a cheap `head=1` check. Your existing apps keep working unchanged and the URL stays the same.

1. Open script.google.com and the **AppADay Sync** project.
2. Open Code.gs, select all, and paste the full contents of `AppsScript-Code.gs` from this repo. Save.
3. Project Settings (gear on the left) > Script Properties > Add script property. Name `SYNC_PASSPHRASE_217`, value a new passphrase of 12 or more characters that you will share with the closeout team. Keep `SYNC_PASSPHRASE` as it is. Save.
4. Deploy > Manage deployments > select the active web app deployment > pencil (Edit) > Version: **New version** > Deploy. Do not use New deployment, which would make a new URL.
5. Check: open `YOUR_EXEC_URL?app=217&pass=YOUR_217_PASSPHRASE&head=1` in a browser. You should see `{"rev":0,"updatedAt":""}`. Adding `&head=1` with app 163 and the 217 passphrase should say unauthorized.
6. In Closeout, Settings > Team sync: paste the /exec URL and the 217 passphrase, tap Save and sync now.

**Join by QR code.** On your phone, Settings > Team sync > **Show join QR** displays a QR code of the sync URL with the passphrase (`...exec#pass=...`). A coworker opens Closeout, enters their initials, then Settings > Team sync > **Scan QR** and points their camera at your screen; both fields fill and they tap Save and sync now. A QR code from any generator works too, either the plain URL or the URL with `#pass=` on the end. The `#pass=` part is only used to fill the field and is never sent anywhere. Treat the join code like the passphrase itself: show it in person, never post a photo of it.

**Share the AI key by QR code.** Settings > Claude > **Show key QR** displays the Closeout key as a QR code, but only a key saved for Closeout with This app only; a shared default key used by your other apps is never shown. On the coworker's phone, Settings > Claude > **Scan key QR** saves it for Closeout only on that phone (the scanner rejects key codes made for other app numbers). Anyone who scans it can spend on that key, so show it in person and revoke the key in the Anthropic Console when the closeout is done. The QR codes are drawn by code inside the app; nothing is sent to an outside service.

Give coworkers the URL and the 217 passphrase only. The master passphrase stays yours. Copy the same `AppsScript-Code.gs` into the app 163 repo when convenient so both repos hold the current version. If you move to the home server (`sync-server.js` in the 163 repo), it needs the same two additions.

## Privacy

Full photos stay in IndexedDB on the device that took them. Only small thumbnails (under 6 KB each, shown with the synced file size in Settings) ride in the synced file in the owner's Drive. Photos go to Anthropic only when you tap Analyze or Identify. The API key and sync passphrase live in this browser's storage and are never in the source. JSON backup (Settings) saves the ledger and thumbnails, not full photos; restore can merge or replace.

## Development

Single `index.html`, inline CSS and vanilla JavaScript, no build step. Pure logic (Code 128 encoder, label grids, merge, report grouping and 13-line pagination, CSV, AI response normalizer, item IDs) sits between `/* CORE-START */` and `/* CORE-END */`.

Run the tests (Node 18 or later, no dependencies):

```
node test.js
```

Storage keys: localStorage `appaday-217-closeout` (ledger), `.settings`, `.meta`; IndexedDB database `appaday-217-closeout` (photos, captures).
