# IC-706 Memory Programmer User Manual

Use the IC-706 Memory Programmer to read, organize and write memories on an Icom IC-706, IC-706MKII or IC-706MKIIG. The app runs in a desktop browser and talks to the radio’s CI-V REMOTE jack through a serial interface such as a CI-V-configured Digirig Mobile. You can work without a connected radio or practice with the simulator.

[Open the IC-706 Memory Programmer](https://toddinpal.github.io/ic706-memory-programmer/)

## Contents

1. [Start here](#1-start-here)
2. [Install, connect and disconnect](#2-install-connect-and-disconnect)
3. [Supported radios and memory types](#3-supported-radios-and-memory-types)
4. [Find channels and interpret their status](#4-find-channels-and-interpret-their-status)
5. [Read, edit, write and clear memories](#5-read-edit-write-and-clear-memories)
6. [Channel editor reference](#6-channel-editor-reference)
7. [Program simplex, duplex and split channels](#7-program-simplex-duplex-and-split-channels)
8. [Copy an exact transmit CTCSS tone](#8-copy-an-exact-transmit-ctcss-tone)
9. [Set up the 50-tone bank on the MkIIG](#9-set-up-the-50-tone-bank-on-the-mkiig)
10. [Complete settings on the radio](#10-complete-settings-on-the-radio)
11. [Import, export and back up a channel plan](#11-import-export-and-back-up-a-channel-plan)
12. [Practice with the simulator](#12-practice-with-the-simulator)
13. [Troubleshoot and recover](#13-troubleshoot-and-recover)
14. [References and glossary](#14-references-and-glossary)

## 1. Start here

| Goal | Steps |
| --- | --- |
| Try the app | Open the [hosted app](https://toddinpal.github.io/ic706-memory-programmer/) and choose **Try simulator**. |
| Back up an existing radio | Connect, choose **Read all**, review uncertain TX settings and choose **Export CSV**. Record exact tones and other front-panel settings that the app cannot read. |
| Program one memory | Read the destination, edit it, choose **Save draft**, then **Write channel** and confirm. Recall the memory on the radio and verify its settings. |
| Add a name or listening note | Edit **Memory name** or **Comment** and choose **Save details**. This updates the browser plan immediately. |
| Program a repeater tone | On the radio, prepare an FM-T memory with the tone you need. On the destination, select it under **TX CTCSS preset**. |
| Set up all 50 preset tones | Connect a MkIIG, open **CTCSS preset setup** and step through memories 50–99. You choose each exact tone on the radio. |

The browser plan, radio memories and VFO settings are separate places. **Save draft**, **Save details** and **Import CSV** change the plan. **Write channel**, **Write pending** and the guided setup’s **Save preset** change radio memories. Reading selects a memory on the radio. Writing and preparing a preset can change the active mode, frequency and tone settings on VFO A and, for split writes, VFO B. Note any VFO settings you want to restore afterward.

For the first write, use a spare regular channel and read it first. Keep the radio controls idle during transfers. You can verify memories and their tone settings at the radio without transmitting.

## 2. Install, connect and disconnect

### Open the hosted app

1. Open the [IC-706 Memory Programmer on GitHub Pages](https://toddinpal.github.io/ic706-memory-programmer/). Use desktop Chrome or Edge for radio programming. The hosted app requires an internet connection to load and runs without Node.js.
2. Choose **Try simulator** to practice, or follow the cable and connection steps below. The browser asks you which serial port the app can use.

The radio commands go directly from the browser to your Digirig, and the channel plan stays in browser storage. To move a plan from localhost, export it to CSV in the local app, then import the file into the hosted app. Check **Pending writes** after the import because imported frequency rows can become drafts.

### Browser compatibility

| Browser | Web Serial | Digirig use |
| --- | --- | --- |
| Current desktop Chrome or Edge | Available | Recommended for radio programming on Windows, macOS, and Linux. |
| Desktop Firefox 151+ | Available | Unverified with the Digirig. |
| Current Safari | Unavailable | Simulator-only. Choose **Try simulator**. |

For radio programming, open the app over HTTPS or on `localhost` and allow access to the Digirig port when prompted. The simulator runs without serial access. [Web Serial requirements](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API) · [Firefox Web Serial support](https://hacks.mozilla.org/2026/05/web-serial-support-in-firefox/) · [Browser support table](https://web-platform-dx.github.io/web-features-explorer/features/serial/)

### Run offline with Node.js

1. Install [Node.js](https://nodejs.org/en/download) 20 or later. Use a current desktop Chrome or Edge on Windows, macOS or Linux for serial access.
2. Download and extract the project ZIP from GitHub’s **Code** menu or clone the [project repository](https://github.com/toddinpal/ic706-memory-programmer).
3. Open a terminal in the extracted project folder, where you can see `package.json` and `server.js`.
4. Run `npm start`. If PowerShell blocks the npm script shim on Windows, run `npm.cmd start`. The equivalent direct command is `node server.js`. There are no application dependencies to install.
5. Leave the terminal running and open [http://localhost:7060](http://localhost:7060) in the browser. Use the same address and browser profile each time to see the same saved plan.

Open the app through the local server. Double-clicking `index.html` opens it as a file and can prevent its scripts from loading. The server listens on the computer’s loopback interface and the app can run offline. The browser’s Web Serial API provides port access from a suitable secure context such as localhost. [Chrome Web Serial guide](https://developer.chrome.com/docs/capabilities/serial)

### Connect the cables

| From | To |
| --- | --- |
| Computer USB port | Digirig Mobile USB port, using a USB data cable |
| Digirig’s green **SERIAL** jack | Icom **REMOTE** jack, using the CI-V cable from the IC-706 cable set |

Use the Digirig Mobile’s **CI-V** serial configuration. Its RS-232 and logic-level configurations are for other radio interfaces. With the Digirig IC-706 cable that has straight and right-angle plugs, the straight connector goes to the Digirig and the right-angle connector goes to the radio. The audio/PTT cable can stay unplugged for the entire memory-programming session. [Digirig serial configurations](https://digirig.net/selecting-digirig-configuration/) · [IC-706 cable set](https://digirig.net/product/icom-ic-706-cords-for-digirig-mobile/)

### Match the radio and app settings

1. At the radio, set **CI-V BAUD** to a fixed rate such as **9600** where supported, note **CI-V ADDRES**, and set **CI-V TRN** and **CI-V 731** to **OFF**. With CI-V 731 off, the radio uses the five-byte frequency format the app expects. Turn off **Auto Repeater** while writing if your radio and regional version have that feature. [Icom IC-706MKIIG instruction manual, Initial Set](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=58)
2. On a MkIIG, enter Initial Set with the radio off by holding **LOCK** while pressing **POWER**. Step through items with **MENU** and use the main dial to change values. Power off, then power on normally to return to operation. Menu item numbers can differ by model or manual revision. [Icom IC-706MKIIG instruction manual, Set Mode](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=50)
3. In the app, select your **Radio model**. Enter the address as hexadecimal digits, such as `58` for a stock MkIIG. Omit the `H` suffix and `0x` prefix. The app accepts `01` through `7F`. Set **Baud rate** to match the radio. The menu offers 300, 1200, 2400, 4800, 9600 and 19200 baud. Choose a rate your radio supports.
4. Stop scanning and close other applications or tabs that may be using the serial port. Click **Connect serial port** and select the Digirig’s port in the browser dialog.
5. Look for **Radio connected** and a message saying the selected model responded. A MkIIG connection also checks the radio’s CI-V identification response. The app saves successful address and baud settings for the selected model.
6. Select a known channel and choose **Read channel**. Compare RX frequency and mode with the radio before attempting a write.

On Windows, look for the CP210x serial bridge under **Ports (COM & LPT)** in Device Manager. Unplug and replug the Digirig if you need to identify which COM entry belongs to it. `COM4` is one possible assignment. On macOS, look for a USB serial device such as `/dev/cu.SLAB_USBtoUART` or another `/dev/cu.*` device that appears with the adapter. On Linux, the CP210x bridge commonly appears as `/dev/ttyUSB0` or another `ttyUSB` device. Use the OS-specific setup guide if it is missing or inaccessible. [Digirig setup guide](https://digirig.net/getting-started-with-digirig-mobile/) · [Silicon Labs CP210x drivers](https://www.silabs.com/developers/usb-to-uart-bridge-vcp-drivers)

### End a session or load an updated app

Wait for any active operation to finish. Click **Disconnect** to release the port. Saved plans stay in the browser. If you are running the offline version, press **Ctrl+C** in the terminal to stop its local server. To load an app update, disconnect, then reload the page at the same address. If it still shows the older layout, use the browser’s hard reload and reconnect.

## 3. Supported radios and memory types

| Model | Stock CI-V address | Regular | Scan edges | Call channels | Repeater writing |
| --- | --- | --- | --- | --- | --- |
| IC-706 | `48` | 1–99 | P1, P2 | C. Plan entry and front-panel programming. | Signed offsets become split RX/TX memories. |
| IC-706MKII | `4E` | 1–99 | P1, P2 | C, 2 m | Signed offsets become split RX/TX memories. |
| IC-706MKIIG | `58` | 1–99 | 1A/1B, 2A/2B, 3A/3B | C1, 2 m. C2, 70 cm. | Supported FM offsets use native duplex. Other offsets become split memories. |

- **Regular memory** can hold simplex, repeater or split settings. Only regular memories can be cleared through the app.
- **Scan edge** holds one frequency and mode. Use the pair for the low and high ends of a programmed scan range. The app edits the endpoints individually. It does not set up or start a scan.
- **Call channel** is a radio shortcut. The editor enforces its designated band for RX and TX. To program the original IC-706’s **C** from the plan, use the radio’s front panel and its manual.
- The guided tone bank uses regular memories **50–99** on the MkIIG. You can still use these slots for normal memories if you do not reserve them for tones.

The app accepts frequencies from 0.300 MHz up to, but below, 200 MHz on the original IC-706. On the MkII and MkIIG the lower bound is 0.030 MHz. The MkIIG profile also accepts 400–470 MHz inclusive. These are editor validation bounds. Your radio’s coverage and transmit capabilities depend on its model and market version. Use the appropriate Icom manual to check coverage. [IC-706 manual](https://www.rigpix.com/icom/ic706_manual.pdf) · [IC-706MKII manual](https://www.radiomanual.info/schemi/ICOM_HF/IC-706Mk2_user.pdf) · [Icom IC-706MKIIG manual](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf)

## 4. Find channels and interpret their status

Choose a row to open it in the editor. Use **Find a channel** to search displayed channel numbers, names, comments, RX frequencies, bands and modes. A search is a case-insensitive text match. Regular numbers 1–9 display with a leading zero. The table’s **Band** filter uses the RX frequency. A blank call channel can still show its assigned band.

| View | Rows shown |
| --- | --- |
| **All channels** | The full memory map for the selected model, subject to search and band filters. |
| **Programmed or planned** | Rows with an RX frequency, excluding queued clears. |
| **Pending writes** | Drafts and queued clears, subject to search and band filters. |
| **Scan edges and calls** | The selected model’s special channels. |

| Status | Meaning |
| --- | --- |
| **Unread** | The plan has no current read of that slot. An unread row may have a name and comment. |
| **Read** | Radio settings were retrieved or imported as a row with unknown TX setup. Check any plan annotations against the radio. |
| **Blank** | The app read an empty slot, confirmed a clear or imported a row marked blank. A local name or comment can still appear. |
| **Draft** | A plan change is saved and eligible for writing if the channel supports CI-V. An imported row can also become a draft. |
| **Clear queued** | A regular memory will be cleared if the queued action is written. **Undo clear** cancels the queue before it is written. |
| **Written** | The write finished and the app’s checks passed. See the verification checklist for fields to check on the radio. |

The **TX setup** column shows a signed offset, a split TX frequency, **Simplex** or **Unknown**. A question mark followed by a value indicates that the app read an offset magnitude without establishing the direction. Table filters change the view. **Read all** and **Write pending** operate on their full eligible sets even when some rows are hidden.

## 5. Read, edit, write and clear memories

### Read one channel

1. Connect. Select a channel and choose **Read channel** below the editor.
2. If the row has a draft or queued clear, the app asks whether to replace it. Cancel if you want to preserve the pending change.
3. Compare the result with the radio. Reads keep the browser’s name and comment. A populated read can also retain numerical tone and scan-selection notes from the previous plan. Treat retained notes as annotations.

### Read the radio in bulk

Choose **Read all** to read the CI-V-accessible channels. The app skips saved drafts and queued clears. If the radio explicitly rejects individual reads, the app can continue and list the rejected slots at the end. A timeout or other link failure stops the operation. Choose **Stop after channel** to stop once the current channel is finished. Results from completed channels are kept.

### Save a change in the plan

- Change only **Memory name** or **Comment** and choose **Save details**. You can do this even on an unread or blank memory. It preserves the row’s current status, including an existing pending action.
- If you also change a programming field, choose **Save draft**. Changes to radio settings normally create a pending write. On a previously read or written row, changes limited to front-panel notes can keep its current status when the programmable values and preset are the same.
- Save before choosing another channel, switching models or using the read/write controls. Some actions show a **Discard unsaved edits?** prompt. Typing in the editor does not save the values by itself.

### Write one channel or a batch

1. Review the draft, especially **Duplex**, the computed TX frequency and the preset slot. Read the intended destination before you start editing if you need to check its current contents.
2. Use **Write channel** for the selected pending row or **Write pending** for all eligible drafts and queued clears. Review the confirmation and choose **Write to radio**. If you are using a preset whose source is also queued in the batch, write the destination by itself.
3. Watch the operation message. To interrupt a batch, choose **Stop after channel** and keep the cable attached while the current channel finishes.
4. Recall each changed memory on the radio. Check the channel number, frequency, operating mode, TX arrangement and any exact tone or other front-panel setting you rely on.

The app checks RX frequency, mode and an explicitly chosen IF filter before and after writing. A native duplex write checks the offset magnitude before and after the memory save. A split write checks the staged TX frequency, and the MkIIG also attempts to verify it from the stored memory. The radio display is the place to check the native duplex sign and exact CTCSS frequency. If a write fails after starting, some changes may already be on the radio. Read the operation message and inspect the affected memory before retrying.

### Clear a regular memory

1. Select the regular slot and make sure there are no unsaved edits in the editor.
2. Choose **Stage clear**. The status becomes **Clear queued**. Choose **Undo clear** if you change your mind before sending it.
3. Choose **Write channel** or **Write pending**, review the clear count and confirm. The app checks that the memory now reads as blank.
4. Verify **BLANK** on the radio. The browser can retain the local name and comment after the clear. Use **Save details** to remove them from the plan if desired.

There is no radio undo for a completed write or clear. Restoring a memory requires programming it again using known settings or a backup, with front-panel work for any settings the app could not capture.

## 6. Channel editor reference

| Field | What to enter | What the app does with it |
| --- | --- | --- |
| **Memory name** | A label that makes the channel recognizable. | Saves it in the plan and CSV. The app imposes no character limit. It trims leading and trailing whitespace. The MkIIG radio’s own name is set separately and holds up to nine characters. |
| **RX frequency** | The frequency your radio listens to, in MHz. Use a period, up to six decimal places and a leading zero below 1 MHz. | Writes the receive frequency. `146.700` and `146.7` represent the same frequency. |
| **Band** | Calculated from RX frequency. | Displays HF below 30 MHz, 6 m at 50–54 MHz, 2 m at 144–148 MHz, 70 cm at 420–450 MHz, or Other. The named VHF and UHF intervals include their endpoints. |
| **Mode** | LSB, USB, AM, CW, RTTY, FM or WFM. | Writes the mode. Select **FM** for an FM repeater, including when the radio should show FM-T. **WFM** is receive-only in the editor. |
| **IF filter** | **Radio default** or **Code 00**, **Code 01**, **Code 02**. | With the default, the app sends the mode without an explicit filter. With a preset selected, the default becomes **Use preset filter**. Explicit codes override it. Code meaning depends on the model, mode and installed filters. |
| **Duplex** | **Simplex**, **− offset**, **+ offset**, **Split** or **Unknown**. | Controls how RX and TX are arranged. You must resolve **Unknown** before writing. |
| **Offset** | A positive magnitude in MHz when a signed duplex option is selected, for example `0.600`. | Computes TX using the sign selected in **Duplex**. Look below the editor for the computed frequency. |
| **TX frequency** | The complete TX frequency in MHz when **Split** is selected. | Writes the second frequency of the split. Select **Split** to see **TX frequency** as an editable field. |
| **Tone mode** | **Radio setting**, **Off**, **Tone**, **TSQL** or **1750 Hz burst**. | The MkIIG can write the **Off**, **Tone** and **TSQL** switches for FM memories. **Radio setting** leaves the switch state to the radio’s VFO settings. On earlier models use the front panel or copy a preset. **1750 Hz burst** is a plan note. |
| **TX CTCSS** | An optional numeric note in Hz, such as `100.0`. | Records the intended TX tone. The exact frequency comes from the radio’s existing settings or from the chosen radio memory when you use a preset. |
| **TX CTCSS preset** | **No preset** or an eligible radio memory slot. | Copies the source memory’s existing exact TX tone through the VFO. The picker is available on regular FM memories and CI-V-accessible FM call channels. A preset selects and locks **Tone** in the editor. |
| **RX TSQL** | An optional numeric note in Hz, such as `100.0`. | Records the tone that should open the receive squelch. Set the exact value at the radio. |
| **Scan select** | **Radio setting**, **Selected** or **Unselected**. | Stores the desired select-scan flag for regular memories in the plan. Set it at the radio. |
| **Comment** | Optional notes, such as a site name, net, operating tip or what to listen for. | Saves searchable, multiline text in the plan and CSV. The app imposes no character limit. |

The table and editor may display different representations of the same channel. For example, a memory written as **− offset** remains a signed offset in the plan immediately after the write. Reading it again may yield **Unknown** and a magnitude because the app cannot determine the stored sign. Front-panel instructions and filter information are in the manuals for each model. [IC-706](https://www.rigpix.com/icom/ic706_manual.pdf) · [IC-706MKII](https://www.radiomanual.info/schemi/ICOM_HF/IC-706Mk2_user.pdf) · [IC-706MKIIG](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf)

## 7. Program simplex, duplex and split channels

### Simplex or receive-only

Select a spare slot, enter **RX frequency** and **Mode**, and choose **Simplex**. A simplex channel uses the same frequency on both sides. For an FM simplex channel intended for ordinary carrier squelch, choose **Off** on the MkIIG. On earlier models check the tone state at the radio. For a receive-only WFM entry, the editor fixes **Duplex** to **Simplex**. Save and write as usual.

### Standard repeater with a signed offset

1. Enter the repeater output in **RX frequency**. This is the frequency you listen on.
2. Set **Mode** to **FM** and choose **− offset** or **+ offset**, as appropriate.
3. Enter the offset magnitude in **Offset**. For a negative 600 kHz offset, choose **− offset** and type `0.600`. The app subtracts it from RX. A positive offset adds it.
4. If the repeater needs a transmit tone, use a prepared **TX CTCSS preset** or set the tone on the radio. Leave RX tone squelch off for ordinary monitoring unless you know the required downlink tone.
5. Save and write. Recall the memory and check the sign, tone state and exact tone.

On the MkIIG, a positive magnitude in 100 Hz steps uses native FM duplex through 5.000 MHz when both RX and computed TX are within the app’s 70 cm band of 420–450 MHz. Elsewhere it uses native FM duplex through 4.000 MHz. A supported minus or plus offset should show **DUP−** or **DUP+**. Explicit **Split**, offsets outside those rules and signed offsets written by the earlier profiles use separate RX and TX frequencies. The radio can show **SPL** for those settings.

#### Example with a 600 kHz offset

For the Boulder Amateur Radio Club 2 m repeater example, choose a spare regular memory and use the following fields. Slot 62 must already hold the 100.0 Hz transmit tone if you use the standard bank. A club or coordination listing can change, so use its current listing when programming. [Colorado Council of Amateur Radio Clubs coordination list](https://coordination.ccarc.net/cgi-bin/ccarc/fcpub?OPT=LIST)

| Field | Value |
| --- | --- |
| **Memory name** | Boulder Amateur Radio Club 2 m |
| **RX frequency** | `146.700` MHz |
| **Mode** | **FM** |
| **Duplex** | **− offset** |
| **Offset** | `0.600` MHz |
| **TX CTCSS preset** | **62**, prepared for `100.0` Hz |
| **Comment** | Listen for local voice traffic and club nets. |

The expected TX frequency is **146.100 MHz**. On the MkIIG, verify **FM-T**, **DUP−** and **100.0 Hz**. The 70 cm preset can supply the tone to this 2 m memory.

#### Example with a 5 MHz offset

On the MkIIG, enter `448.800` MHz RX, **FM**, **− offset** and `5.000` MHz. With a standard bank already programmed, choose **58** for an 88.5 Hz tone. The expected TX is **443.800 MHz**, with **DUP−** on the radio. If you choose **Split** and enter `443.800` directly, the two frequencies are the same as in the duplex example and the radio shows **SPL**.

### Explicit split

Use **Split** when you have separate RX and TX frequencies. Enter the downlink or repeater output under **RX frequency** and the uplink or repeater input under **TX frequency**. Confirm that the two fields are in the correct order before you save. The app uses VFO A for RX and VFO B for TX.

For an MkIIG example, the ISS FM voice repeater uses `437.800` MHz downlink, `145.990` MHz uplink and a 67.0 Hz uplink tone from a programmed slot **50**. Choose **FM** and **Split**. Verify the two frequencies and the tone on the TX side. These are nominal frequencies. Check ARISS for availability and use a separate tool for pass predictions and Doppler correction. [ARISS station status and frequencies](https://www.ariss.org/current-status-of-iss-stations.html)

### Resolve an unknown TX setup

If a populated FM memory reads back with a question mark and, for example, `0.600`, use the radio display and your original settings to decide whether the offset is positive or negative. Choose the proper sign and enter `0.600` if needed. For a known simplex memory choose **Simplex**. For a split with known frequencies choose **Split** and enter the exact TX frequency. A fresh read cannot always supply this information. Use the radio to confirm before sending a new write.

The IC-706 and MkII profiles generally report **Unknown** on populated regular and call memories that use a mode other than WFM. On the MkIIG the app also tries to read the other side of a split memory and, for FM, the offset magnitude. A successful split read can supply the TX frequency directly. Scan edges and WFM memories read back as simplex.

## 8. Copy an exact transmit CTCSS tone

The tone workaround transfers a stored FM memory into the VFO, then tunes the VFO to the destination settings before saving it. The frequency in **TX CTCSS** is a note. The chosen **TX CTCSS preset** supplies the actual tone. You can copy from a different band supported by the radio, including a 70 cm preset to a 2 m destination. Copying uses the source memory without writing to it.

### Check the source

1. On the radio, recall a different regular FM memory or a CI-V-accessible FM call channel with transmit tone encoding enabled. The MkIIG shows **FM-T** for transmit tone encoding. Use a dedicated simplex preset if you are creating a source.
2. Check the precise source tone in the radio’s repeater tone menu. On the MkIIG this is **Q6 RPTR TONE** in Quick Set. A name like **100.0** in the app is only a label. A local FM row can also show a tone followed by **(plan)** in the picker. Both are reminders to check the radio.
3. Leave the source out of any batch that writes the destination. A saved edit to a source in the browser has no effect on the copy until you program the source radio memory.

### Program and verify the destination

1. In the app, select the destination, choose **FM** and set RX, duplex and TX or offset as needed.
2. In **TX CTCSS preset**, select the source by its memory number. The picker can include unread slots under **Other memory slots**, so reading the source into the plan is optional. If the plan marks the desired source blank or as a non-FM memory, read it again after preparing it on the radio.
3. Leave **Use preset filter** selected to carry the preset’s filter, or choose a filter code. The app automatically selects **Tone**. If you fill in **TX CTCSS**, keep the note consistent with the source you verified.
4. Choose **Save draft** then **Write channel**. Confirm the write.
5. On the radio, recall the destination and check the stored frequencies, TX arrangement and exact tone. For a split, check the TX side and return the display to RX afterward.

The MkIIG checks the FM-T switch on a source when the radio reports it. Earlier models need a front-panel check. A source can fail validation if it is physically blank, is in another mode, uses TSQL instead of FM-T, or cannot be transferred successfully. If you have a known working source in memory 1, it can be used even if the 50-tone bank is empty.

## 9. Set up the 50-tone bank on the MkIIG

The IC-706MKIIG has 50 CTCSS frequencies from 67.0 to 254.1 Hz. The app maps them to memories 50–99. You can program only the tones you use, or populate the entire bank. The guide handles the memory selection, VFO preparation, save and readback. You select the exact frequency in Quick Set for each tone you want to store. [Icom’s MkIIG Quick Set tone table](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=52)

### Save 67.0 Hz to memory 50

1. Select **IC-706MKIIG** and connect. Finish or discard any unsaved editor changes. Open **CTCSS preset setup** above the memory list.
2. Under **Memory and tone**, choose **50 · 67.0 Hz**. Leave **Preset frequency (MHz)** at **446.000** or choose an appropriate frequency for your bank. The preset is stored as FM-T simplex. Its frequency can differ from the frequency and band of the memories that will use its tone.
3. Click **Prepare memory 50** at the bottom of the dialog. The app checks the destination and sets VFO A. If the app finds a pending edit or an occupied memory, choose another slot or use **Review replacement…** only if you intend to replace the existing entry. Back up any needed settings first.
4. Check that the message says VFO A is ready. On the radio, hold **DISPLAY** for about two seconds. Use **MENU** to reach **Q6 RPTR TONE**. Turn the main dial to **67.0 Hz**. Tap **DISPLAY** to leave Quick Set and leave the radio on VFO A. Exit Quick Set after setting each tone.
5. Click **Save preset** in the browser. The app rechecks the target, confirms VFO A’s frequency and FM-T switch, writes the slot and reads back its RX and FM-T state. The frequency displayed as a label in the guide is the value you were asked to set.
6. The guide normally prepares the next unsaved higher-numbered slot. If you want to verify 50 now, click **Close** once the operation finishes. On the radio, recall memory 50, confirm the stored frequency and **FM-T**, and read **Q6 RPTR TONE** without turning the main dial. Tap **DISPLAY** to exit. This checks what the radio actually stored.

### Continue, skip a slot or resume

- On a normal run, the button switches from **Prepare memory N** to **Save preset** when preparation succeeds. After the first save, the next slot may already be prepared and ready for you to set its tone. Watch the memory number, tone and message before using the radio controls.
- If the next slot is occupied or has a pending edit, choose a different slot or review the replacement. A slot can also become occupied between preparation and saving. In that case the guide asks you to prepare again before replacing it.
- Use **Close** to pause after an operation finishes. Reopen the guide to resume from the first slot the local plan does not track as saved, or choose a slot yourself. If you change the selection or the preset frequency, prepare again before saving.
- **Saved** and the progress counter come from the browser plan’s guided setup records. The exported CSV carries names, frequencies and numeric notes. It does not carry the guided completion record or prove the exact stored tone. If you use a new browser profile or import a bank CSV, verify existing presets on the radio before replacing them.
- The guide uses the prior guided preset frequency when one is available in the plan. To enter a new frequency while the guide is already prepared, close and reopen the guide or change the memory selection to reset the current step.

### Use the bundled preset CSV for labels

The MkIIG plan gives slots 50–99 numeric names on first use in a browser profile. The [bundled preset CSV](IC-706MKIIG-CTCSS-presets-50-99.csv) also includes example **446.000 MHz** entries and tone notes. Each has **Unknown** for duplex so importing the list does not queue a write. Import it only if you want those plan entries replaced with the template values. The labels appear in the picker. To put the actual tones on the radio, use the guide or program the slots manually.

### Preset chart

| Memory | Tone (Hz) | Memory | Tone (Hz) | Memory | Tone (Hz) | Memory | Tone (Hz) | Memory | Tone (Hz) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 50 | 67.0 | 60 | 94.8 | 70 | 131.8 | 80 | 171.3 | 90 | 203.5 |
| 51 | 69.3 | 61 | 97.4 | 71 | 136.5 | 81 | 173.8 | 91 | 206.5 |
| 52 | 71.9 | 62 | 100.0 | 72 | 141.3 | 82 | 177.3 | 92 | 210.7 |
| 53 | 74.4 | 63 | 103.5 | 73 | 146.2 | 83 | 179.9 | 93 | 218.1 |
| 54 | 77.0 | 64 | 107.2 | 74 | 151.4 | 84 | 183.5 | 94 | 225.7 |
| 55 | 79.9 | 65 | 110.9 | 75 | 156.7 | 85 | 186.2 | 95 | 229.1 |
| 56 | 82.5 | 66 | 114.8 | 76 | 159.8 | 86 | 189.9 | 96 | 233.6 |
| 57 | 85.4 | 67 | 118.8 | 77 | 162.2 | 87 | 192.8 | 97 | 241.8 |
| 58 | 88.5 | 68 | 123.0 | 78 | 165.5 | 88 | 196.6 | 98 | 250.3 |
| 59 | 91.5 | 69 | 127.3 | 79 | 167.9 | 89 | 199.5 | 99 | 254.1 |

## 10. Complete settings on the radio

These menu steps are for the IC-706MKIIG. Use the corresponding sections of the IC-706 or IC-706MKII manual for those models. On the MkIIG a quick tap of **DISPLAY** cycles through the M, S and G menu groups. **MENU** steps through pages in the current group. Holding **DISPLAY** opens Quick Set. [Icom IC-706MKIIG manual, Panel Description and Set Mode](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf)

### Recall and verify a memory

1. Select **M2**. If the display is in VFO mode, press **F-3 (V/M)** to select memory mode. Look for **MEMO**.
2. Use **M-CH** to choose the memory number. If you have just written the same memory, recall another memory and then return to it to confirm the stored values.
3. Check frequency, mode and TX indication. **FM-T** is transmit tone encoding. **DUP−** and **DUP+** indicate native negative and positive duplex. **SPL** indicates separate RX and TX frequencies.
4. To check the TX frequency without keying, use **F-3 (XFC)** in **M1** when it is offered. Press and hold to view the transmit frequency, then release to return. For a split memory, you can also use **F-2 (A/B)** in **M1** to display the other side. Use **A/B** again to restore RX when you are finished.
5. To verify the exact TX tone, check **Q6 RPTR TONE** for the transmit side. For a split, display the TX side with **A/B** before going into Quick Set. Read the value without turning the main dial, exit Quick Set and return to the receive side. [Icom IC-706MKIIG manual, Split and Repeater Operation](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=32)

### Set or change a tone manually

Prepare the intended FM frequency and duplex or split arrangement. For a new preset, use FM simplex on VFO A. Use **F-3 (TON)** in **M4** to enable transmit tone encoding and look for **FM-T**. Hold **DISPLAY**, select **Q6 RPTR TONE** with **MENU**, turn the main dial to the desired tone, and tap **DISPLAY** to exit. If you need receive tone squelch, check the repeater’s downlink tone, use **Q7 TONE SQL** to set it, and enable the radio’s tone squelch in **M4**. Look for **TSQL** on the radio.

To keep the changes, select the intended memory number and hold **F-1 (MW)** in **M2** for about two seconds. This writes the displayed settings into the selected memory. Before overwriting a previously programmed repeater, confirm RX, mode and duplex or split settings as well as the tone. For a split, pay particular attention to the TX side’s settings. Recall the memory again and check the value you stored. [Icom IC-706MKIIG manual, Repeater and Tone Squelch Operation](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=33) · [Memory Programming](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=43)

For 1750 Hz access, use the radio’s model- and region-specific tone-burst function and procedure. The app can record that a channel uses a burst. [Icom IC-706MKIIG manual, 1750 Hz Tone Burst](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=36)

### Set a radio memory name and display it

1. Recall the desired memory using **M-CH** in memory mode. Tap **DISPLAY** to reach the **G** group and use **MENU** to select **G4**.
2. Press **F-3 (EDIT)**. Turn the main dial to choose a character. Use **F-3** to move right, **F-1** to move left and **F-2** to insert a space in the current position.
3. Enter up to nine characters, for example **BARC 2M**. Press **MENU (EXIT)** to finish and return to **G4**.
4. Leave **G4** on screen and use **M-CH** to recall other memories. The programmed name appears in the dot-matrix area. The main frequency readout can remain visible. [Icom IC-706MKIIG manual, Memory Names](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=44)

The radio name and the browser’s **Memory name** are independently editable. The browser name and **Comment** can be longer and include details you want to find later, such as a repeater site, linked system, net or listening notes.

### Select a memory for select-scan

Recall the regular memory, open **S2** and use **F-2 (SEL)** in memory mode to toggle its select-scan setting. This is the setting recorded in the app’s **Scan select** field. Refer to the radio’s scanning instructions to start a select-memory scan. [Icom IC-706MKIIG manual, Scan Operation](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=46)

## 11. Import, export and back up a channel plan

### Export a backup

1. Select the correct radio profile. If backing up the radio, choose **Read all** first. It keeps pending drafts, so inspect the **Pending writes** view before you treat the file as a snapshot of the radio.
2. Verify and record any settings the app could not establish, including the sign of a native offset, exact CTCSS tones, names stored only on the radio and flags such as select-scan. If you edit a read row to record known radio settings, it can become a draft. You can export it in that state.
3. Choose **Export CSV**. The browser downloads a file such as `ic-706mkiig-memories.csv`. It includes populated rows, known blank rows, queued clears and rows with local names or comments. Filters do not restrict the export.
4. Keep a dated copy before bulk edits or repurposing memory slots. If you manage more than one radio of the same model, export a separate plan for each and identify the radio in the filename. The app keeps one browser plan per model at each app origin.

A CSV includes plan values, names, comments and source memory numbers for preset copies. It cannot reconstruct an exact radio tone unless the specified preset exists on the destination radio or you enter the tone manually. When moving a plan to another radio, check the receiving radio’s slots before writing references to them.

### Import a CSV

1. Select the model for the plan. Export the current plan if you want a recovery copy.
2. Choose **Import CSV** and select a file exported by the app or a file matching its format. Review the replacement confirmation if it appears.
3. The app merges the file by channel number. Rows omitted from the file stay in the plan. An included row replaces the matching plan entry. The import itself has no effect on the radio.
4. Review **Pending writes** with the search cleared and **All bands** selected. A normal frequency row with known TX setup becomes a draft even if the original export came from a successful radio read or write. A `Clear` row becomes a queued clear. Choose individual writes or a reviewed batch to apply the changes.

The app keeps data in browser storage for the selected model and app origin, which includes the scheme, hostname and port. The hosted GitHub Pages app, `localhost:7060`, `127.0.0.1:7060` and another port each have separate plans. Browser profiles and computers also have separate plans. Clearing site data or using a temporary browsing session can remove a local plan. Use CSV to transfer plans and keep backups.

### CSV format

Use the header exactly as exported. Channel IDs are `1` to `99` without leading zeroes, plus the special IDs valid for the model. Include each channel at most once. Use commas as separators, periods for decimal values and quotes around cells containing commas or newlines. Double any quote character inside a quoted cell. Save as UTF-8 so names and comments keep their characters. The two earlier headers that end after **Action** or **TX CTCSS Preset** are also accepted. An import without a **Comment** column keeps existing comments.

```csv
Channel,Name,Frequency,Mode,IF Filter,Duplex,Offset,TX Frequency,Tone Mode,Tone Hz,TSQL Hz,Scan Selection,Action,TX CTCSS Preset,Comment
"2","Example repeater","146.700","FM","","minus","0.600","","tone","100.0","","","","62","Verify preset 62 before writing."
```

| CSV field | Format |
| --- | --- |
| `Frequency`, `Offset`, `TX Frequency` | MHz. For `plus` or `minus`, supply a positive **Offset**. For `split`, supply **TX Frequency**. |
| `Mode` | One of `LSB`, `USB`, `AM`, `CW`, `RTTY`, `FM`, `WFM`. |
| `IF Filter` | Empty for the default or preset filter, or `0`, `1`, `2`. |
| `Duplex` | `simplex`, `minus`, `plus`, `split` or `unknown`. A normal row with `unknown` imports as **Read** and needs a resolved TX setup before writing. |
| `Tone Mode` | Empty for **Radio setting**, or `off`, `tone`, `tsql`, `burst`. |
| `Tone Hz`, `TSQL Hz` | Optional numeric tone notes in Hz. |
| `Scan Selection` | Empty for **Radio setting**, `yes` for selected or `no` for unselected. |
| `Action` | Empty for an ordinary row. `Blank` records an empty memory and `Unread` records an unverified slot. Both require an empty **Frequency**. `Clear` stages a radio clear for a regular memory. |
| `TX CTCSS Preset` | Empty or a different eligible channel ID. For a copy, use `FM` and `tone`. |
| `Name`, `Comment` | Plan text. A blank cell in a present **Comment** column can replace an existing comment. |

Use an export as a template when working in a spreadsheet. Check that the spreadsheet kept channel IDs such as `1A` and numeric names such as `67.0`, and wrote comma-separated values. CSVs from other programmers, including CHIRP, require conversion to this header and field format.

## 12. Practice with the simulator

1. Start the app, select a radio model and choose **Try simulator**. The header changes to **Simulator**. The example plan opens with **Programmed or planned** selected. To see unused slots, choose **All channels**.
2. Select a sample, such as memory 2. Use **Read channel** to see what the simulated radio reports. Compare the readback with the initial sample and re-enter the intended TX setup if it is uncertain.
3. Select a spare regular memory, set a frequency and mode, save a draft and choose **Write channel**. Confirm with **Write to simulator**. Read it back, then practice **Stage clear**, **Undo clear** and a confirmed clear.
4. For a tone exercise, select an FM destination other than memory 2 and choose memory 2 as the source for a 100.0 Hz tone. With the MkIIG profile, you can also open **CTCSS preset setup**, prepare slot 50 and choose **Save preset**. The simulated radio sets the numeric tone for that exercise.
5. Use **Export CSV** if you want to keep the practice plan. Choose **Exit simulator** to return to the real plan. The simulator starts fresh each time and has separate, temporary memory state.

In the simulator you can rehearse the sequence, check field validation and see how a batch or an import behaves. For cable checks, front-panel verification and actual radio behavior, connect to the physical radio.

## 13. Troubleshoot and recover

### The app or port does not open

| Symptom | What to check |
| --- | --- |
| Browser cannot reach the hosted app. | Check the internet connection and open the [GitHub Pages app](https://toddinpal.github.io/ic706-memory-programmer/) directly. If you have the project files and Node.js, use the offline version. |
| Browser cannot reach the offline app. | Run `npm start` from the project folder and leave it running. Check the address printed by the terminal. If `localhost` has a local name-resolution problem, try `http://127.0.0.1:7060`. That address opens a separate browser plan. |
| The terminal reports that port 7060 is in use. | Check for another running copy of the app. If you need another port, run `$env:PORT = '7061'` followed by `npm.cmd start` in PowerShell, or run `PORT=7061 npm start` in a macOS or Linux shell. Open the matching URL. |
| **Connect serial port** is disabled or missing serial access. | Check [browser compatibility](#browser-compatibility) and use the hosted HTTPS page or localhost. If you are in the simulator, choose **Exit simulator** first. A managed browser may restrict serial access. |
| The port chooser opens, but the Digirig is absent. | Verify that the USB cable carries data and that the CP210x port appears in the OS. Try a known data cable and a direct USB socket. On Linux check your account’s serial-device permissions. |
| **No serial port selected.** | Open the chooser again and select the Digirig serial bridge. |
| Opening the port fails. | Close other radio software, terminal programs and app tabs using the port. Disconnect and reconnect USB and check whether the OS reassigned the port. |
| Controls or labels from an updated version are missing. | Reload the hosted page and reconnect. If you are using the offline version, check which project folder the terminal is serving and reload its localhost address. |

If you can open the port but the radio does not respond, use the checks below. If USB enumeration fails even with all radio-side cables disconnected, start with the OS, USB data cable and driver. A hardware loopback, where applicable, should use Digirig’s instructions for its hardware and wiring with the radio disconnected. Seeing the COM port confirms that the computer sees the adapter. A successful CI-V response confirms communication with the radio. [Digirig setup guide](https://digirig.net/getting-started-with-digirig-mobile/) · [Digirig troubleshooting guide](https://digirig.net/troubleshooting-digital-modes/)

### Connection and radio messages

| Symptom or message | What to do |
| --- | --- |
| Radio times out during connection, even though the COM port is visible. | Power on the radio. Reseat the CI-V cable at the Digirig **SERIAL** and Icom **REMOTE** jacks. Check the Digirig’s CI-V configuration, the selected COM port, the CI-V address and the exact baud rate on both sides. Turn off CI-V TRN and CI-V 731, then try a known frequency or an existing memory. |
| **Expected a 5-byte frequency. Set CI-V 731 mode to OFF.** | Turn the radio’s **CI-V 731** setting off, return to normal operation, then reconnect. |
| **The CI-V device did not identify as an IC-706MKIIG.** | Confirm the model on the radio. Check the selected profile and which CI-V device is responding, especially if the bus has more than one radio. |
| **Link interrupted** or **Reconnect before sending more CI-V commands.** | Click **Disconnect**, check the cables or port and connect again. The app blocks further commands on a timed-out link so that a delayed reply cannot be applied to a later command. |
| A batch read lists channels the radio rejected. | Completed results are retained. Check the selected model and try the affected slots individually. The original IC-706 call channel is handled from the front panel. |
| **The radio reported a different receive frequency, mode or filter.** | Check the radio’s range, selected mode and filter code. Choose **Radio default** or **Use preset filter** if an explicit code is inappropriate. Check for Auto Repeater and leave the radio controls idle during the transfer. Inspect the destination before retrying. |
| A native duplex offset is rejected or differs from the plan. | Confirm the MHz value, direction, FM mode and model. Use a 100 Hz increment within the native range, or enter exact frequencies in **Split** if needed. Verify the resulting TX frequency on the radio. |
| The stored split TX frequency could not be verified. | Recall the affected memory and check both sides on the radio before you retry. The write may have occurred before the verification error. |

### Editor, preset and CSV problems

| Symptom or message | What to do |
| --- | --- |
| **TX frequency** is missing. | For an editable complete TX frequency, set **Duplex** to **Split**. For a standard repeater shift, choose a signed offset and enter its magnitude. **Simplex** and **Unknown** disable the numeric control. |
| **Write channel**, **Write pending** or a read button is disabled. | Connect the radio or simulator, wait for any operation to finish and save current edits. **Write channel** requires a draft or queued clear for a CI-V-accessible slot. **Write pending** requires at least one such row. |
| You want to find a spare slot. | Clear search and filters, select a regular channel and read it. **Blank** comes from a successful read of an empty slot or a plan entry that claims it is empty. **Unread** requires a check. Use **Read all** for an overview and inspect a candidate before writing. |
| You expected **Save details**. | Edit only **Memory name** or **Comment**. Changing programming fields as well changes the button to **Save draft**. |
| A plan row has a frequency but says **Unknown**. | Verify the radio’s duplex or split setting. Choose the corresponding setting and save the draft. This behavior also keeps template rows with unknown TX from being queued immediately. |
| The radio shows **SPL**, but you expected **DUP−** or **DUP+**. | On the MkIIG use **FM** and a supported signed offset. Confirm the two frequencies are both inside the app’s 70 cm band if using 5.000 MHz. **Split** always writes separate frequencies, as do signed offsets on the IC-706 and MkII. |
| The **TX CTCSS preset** picker is missing. | Use **FM** on a regular memory or supported call channel. Scan edges have one frequency and mode, and the original IC-706’s call channel is front-panel only. |
| **Tone preset N is blank on the radio** or **must be an FM memory**. | Check the actual source slot number and memory contents. Create and verify an FM-T source on the radio or select a different one. Importing a label does not create a radio preset. |
| **Turn on the TX tone (FM-T) in preset N on the radio first.** | Enable transmit tone on the source, select the exact **RPTR TONE**, and save the source on the radio. Check for **FM-T** before copying. |
| An older app says the preset must be in the same band. | Load the current project and reload the browser page. The current version allows different source and destination bands. The radio still has to accept the destination frequencies. |
| **Preset N is also queued in this write.** | Select the destination and choose **Write channel**. If you intend to change the tone source first, write and verify the source by itself before using it. |
| **CTCSS preset setup** is absent or disabled. | Choose **IC-706MKIIG**, connect or start its simulator, and save any unsaved editor changes. The button is above the list of memories. |
| You can open the guide but cannot find **Save preset**. | Use **Prepare memory N** at the bottom of the same dialog. **Save preset** appears when preparation succeeds. If the button says **Review replacement…**, decide whether to preserve the slot or prepare its replacement. |
| The guide says **Enable FM-T on VFO A before saving the preset.** | Return from Quick Set to VFO A and check frequency and FM-T. Prepare the slot again if the VFO state changed. |
| The stored exact tone differs from the plan. | Check **Q6 RPTR TONE** on the correct memory or split TX side. Confirm the source memory’s actual tone, then correct it and rewrite the destination. In guided setup, set the expected tone on the radio before saving again. |
| A browser name or comment is missing. | Check the app origin, browser profile and model. If you are in the simulator, exit it to return to your real plan. You can restore a previously exported CSV. |
| **Browser storage is unavailable. Export CSV to keep your channel plan.** | Export while the page still has the plan in memory. Reopen the app in a browser session that allows site storage, then import the file if needed. |
| The CSV is rejected. | Start from a fresh app export. Check header spelling and order, duplicate or invalid channel IDs, number format, quoting, actions and the selected model. |

### Recover after a failed write

1. Take note of the failed channel number, the message and the number of completed channels. The completed count is the number of channels that passed the app’s checks. Even with **0 completed**, the current memory may have changed before the failure.
2. Preserve the intended plan. Export it before replacing a draft with **Read channel** if you need those values.
3. If the link is interrupted, disconnect and reconnect. Inspect the affected radio memory and VFOs. A failed split check can leave the radio displaying the other side. Verify which side is shown before using the memory.
4. Compare actual and intended RX, TX, mode, tone and duplex. Review remaining drafts and queued clears. Fix the cause before retrying the specific channel. Check completed writes separately before repeating them.
5. If you need to restore a channel, use the known values or your backup. Recreate exact tone, names or flags at the radio where necessary. Avoid a radio CPU reset as a connection test because it clears radio memories and returns settings to defaults. [Icom IC-706MKIIG manual, Initial Power and CPU Reset](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf#page=19)

If a problem persists, record the radio model, operating system, browser, baud, CI-V address, exact message and the steps that produced it. A simulator result can help distinguish an editor problem from a radio or serial problem. [GitHub issues](https://github.com/toddinpal/ic706-memory-programmer/issues)

## 14. References and glossary

### References

- Icom operating instructions and CI-V command tables. [IC-706](https://www.rigpix.com/icom/ic706_manual.pdf) · [IC-706MKII](https://www.radiomanual.info/schemi/ICOM_HF/IC-706Mk2_user.pdf) · [IC-706MKIIG](https://icomuk.co.uk/files/icom/PDF/productManual/706MK2G_UM_Rev1.pdf)
- Hardware setup, USB drivers and serial configuration. [Digirig setup guide](https://digirig.net/getting-started-with-digirig-mobile/) · [Digirig serial configurations](https://digirig.net/selecting-digirig-configuration/) · [Icom cable set](https://digirig.net/product/icom-ic-706-cords-for-digirig-mobile/)
- Browser serial requirements. [Chrome Web Serial guide](https://developer.chrome.com/docs/capabilities/serial)
- The project’s quick start, preset bank file and license. [README](README.md) · [Preset CSV](IC-706MKIIG-CTCSS-presets-50-99.csv) · [MIT License](LICENSE)

### Glossary

| Term | Meaning |
| --- | --- |
| **Channel plan** | The browser’s working list of settings, pending actions, names and notes. |
| **CI-V** | Icom’s serial interface for radio control. On these radios it is accessed through **REMOTE**. |
| **CTCSS** | Continuous Tone-Coded Squelch System. A low-frequency tone sent with FM audio. Repeater listings may call it **PL** or **access tone**. |
| **Duplex offset** | The direction and frequency difference used to calculate TX from RX. |
| **FM-T** | FM operation with a transmit tone encoder enabled. |
| **MHz / Hz** | The app uses MHz for radio frequencies and offsets, and Hz for tone notes. 600 kHz equals 0.600 MHz. |
| **RX / TX** | Receive and transmit, from your radio’s point of view. |
| **Split** | Separate receive and transmit frequencies stored as a pair. |
| **TSQL** | Tone squelch. The receiver opens the squelch for a matching tone. |
| **VFO A / VFO B** | The radio’s tunable operating registers. The app uses A for receive staging and B when it needs a separate split transmit frequency. |
