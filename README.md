# IC-706 Memory Programmer

A browser app for editing memories on the Icom IC-706, IC-706MKII and IC-706MKIIG with a Digirig Mobile configured for CI-V. The app uses Web Serial to talk directly to the Digirig serial port. Channel plans are stored in the browser, and CSV files provide a portable copy.

## Open the app

1. Open the [IC-706 Memory Programmer](https://toddinpal.github.io/ic706-memory-programmer/). Use desktop Chrome or Edge for radio programming.
2. Choose **Try simulator** to practice, or connect your Digirig, choose **Connect serial port** and select its port.

The hosted app requires no Node.js installation. If you used the app on localhost, export your plan there and import the CSV into the hosted app. Each address has its own browser storage.

The [User Manual](USER-MANUAL.md) covers installation, programming, the CTCSS preset bank, CSV backups and troubleshooting.

## Browser compatibility

| Browser | Web Serial | Digirig use |
| --- | --- | --- |
| Current desktop Chrome or Edge | Available | Recommended for radio programming on Windows, macOS, and Linux. |
| Desktop Firefox 151+ | Available | Unverified with the Digirig. |
| Current Safari | Unavailable | Simulator-only. Choose **Try simulator**. |

For radio programming, open the app over HTTPS or on `localhost` and allow access to the Digirig port when prompted. The simulator runs without serial access. [Web Serial requirements](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API) · [Firefox Web Serial support](https://hacks.mozilla.org/2026/05/web-serial-support-in-firefox/) · [Browser support table](https://web-platform-dx.github.io/web-features-explorer/features/serial/)

## Run offline with Node.js

1. Open a terminal in this folder with Node.js 20 or later installed.
2. Run `npm start`.
3. Open [localhost:7060](http://localhost:7060) in desktop Chrome or Edge on Windows, macOS or Linux. Use **Try simulator** to try the editor without a radio.

The server listens on the local computer. After you have Node.js and the project files, you can run the app offline without installing any other dependencies. Run `npm test` for the protocol and CSV tests.

## Connect and program

1. Connect the CI-V cable between the Digirig’s serial jack and the Icom’s **REMOTE** jack. Connect the Digirig to the computer over USB. The audio/PTT cable can stay unplugged. [Digirig IC-706 cable set](https://digirig.net/product/icom-ic-706-cords-for-digirig-mobile/)
2. Match the CI-V address and baud in the app to the radio. The stock addresses are `48`, `4E` and `58` in hex, respectively. Set **CI-V 731** and **CI-V TRN** to **OFF**. Turn off Auto Repeater for writes on radios that offer it.
3. Close other software using the port. Click **Connect serial port** and select the Digirig’s port. The browser asks for serial access. The Digirig uses a CP210x serial bridge. [Digirig setup guide](https://digirig.net/getting-started-with-digirig-mobile/) · [Chrome Web Serial documentation](https://developer.chrome.com/docs/capabilities/serial)
4. Select a channel and use **Read channel**. Use **Read all** and **Export CSV** to capture the settings that CI-V can read. For a first write, edit a spare memory, **Save draft**, then **Write channel** and inspect the result on the radio. **Write pending** sends the saved drafts and staged clears. **Read all** keeps pending drafts. To remove a memory, choose **Stage clear**, then confirm a write.

Reads select memory mode. Writes use VFO A and may also use VFO B for split channels. Keep the radio controls idle during a transfer and expect VFO settings to change. The app checks RX frequency, mode and any explicitly selected filter after every write. If a link error interrupts a write, check the affected memory before retrying.

## Set up the IC-706MKIIG CTCSS preset bank

1. Connect the MkIIG and open **CTCSS preset setup** above the channel list. The guide and preset CSV use the same 50–99 layout. The browser plan names those memories by tone frequency, such as **67.0** in memory 50.
2. Choose the preset frequency for the band you want to use. The default is **446.000 MHz** for 70 cm. Select a memory and click **Prepare memory**. The app checks the destination and sets up VFO A for FM-T simplex. Occupied memories and pending drafts require confirmation before replacement.
3. On the radio, hold **DISPLAY** for two seconds, use **MENU** to reach **Q6 RPTR TONE**, and turn the main dial to the tone shown in the guide. Tap **DISPLAY** to exit Quick Set. Keep the radio on VFO A and click **Save preset**.
4. The app verifies the saved receive frequency and FM-T setting over CI-V and prepares the next memory. You can choose a different slot from the list or close the guide and resume later. Recall a saved memory and check **RPTR TONE** on the radio to verify the exact tone. [Icom’s Quick Set tone table](https://www.repeater-builder.com/icom/pdfs/ic-706mk2g-user-man.pdf#page=52)

## Copy a transmit CTCSS preset

1. On the radio, find or program an FM memory with the desired transmit CTCSS frequency and the tone encoder enabled (**FM-T**). The preset can be on a different band from the destination channel.
2. In the editor for the destination channel, choose **FM**, then pick that radio memory under **TX CTCSS preset**. You can pick by channel number before reading it into the plan. Use **IF filter** to override the filter loaded from the preset.
3. Choose **Save draft**, then **Write channel**. The app loads the preset into the VFO, tunes to the destination frequencies and writes the destination. If a pending batch also edits or clears the source, write the destination on its own.
4. Check the exact TX tone on the radio after writing. CI-V can confirm that the memory transfer was accepted and can read back frequency and mode. The exact tone frequency remains unavailable through CI-V. **RX TSQL** and memory names are front-panel settings.

The simulator covers preset copies for all three profiles. A Digirig test on the IC-706MKIIG confirmed that a 70 cm preset’s exact tone carried over to a saved 2 m repeater memory. [Repeater-Builder’s tone workaround](https://www.repeater-builder.com/icom/icom-index.html) · [Icom CI-V memory-to-VFO command](https://www.radiomanual.info/schemi/ICOM_VU/Icom_CI-V_reference_manual_1993.pdf#page=27)

## Model support and readback

| Model | CI-V address | Channels | Offset handling |
| --- | --- | --- | --- |
| IC-706 | `48` | 1–99 and P1/P2. The C call channel is kept in the plan for front-panel programming. | Offset converted to an explicit split TX frequency. |
| IC-706MKII | `4E` | 1–99, P1/P2 and C | Offset converted to an explicit split TX frequency. |
| IC-706MKIIG | `58` | 1–99, 1A–3B and C1/C2 | FM offsets in 100 Hz steps use native duplex up to 5 MHz within 70 cm and up to 4 MHz elsewhere. Other offsets use split TX. |

The app derives the band from RX frequency. **IF filter** accepts the CI-V codes from the radio manual. The meaning of a code varies with mode, model and installed filters. With **Radio default**, the app sends the mode alone. [IC-706 CI-V commands](https://www.rigpix.com/icom/ic706_manual.pdf#page=42) · [IC-706MKII CI-V commands](https://www.radiomanual.info/schemi/ICOM_HF/IC-706Mk2_user.pdf#page=44) · [IC-706MKIIG CI-V commands](https://www.rigpix.com/icom/ic706mkiig_manual.pdf#page=49)

Memory names, numeric CTCSS entries, 1750 Hz burst selections and the select-scan flag are plan fields for front-panel entry. The MkIIG can send the Tone and TSQL switches over CI-V using the tone frequencies already on the radio. On earlier models the preset supplies the transmit tone setting, and you can also set the tone mode from the front panel. For front-panel completion, use the memory-name menu, the FM quick-set tone menus and **SEL** in the **S2** memory-mode display. [IC-706MKIIG instruction manual](https://www.rigpix.com/icom/ic706mkiig_manual.pdf) · [IC706_BKT notes on CI-V limitations](https://manualzz.com/doc/6479482/icom-ic-706--mkii--mkii-g-radio-transceiver--ic706_bkt-so...)

The MkIIG can read the offset magnitude and attempt to read the split TX frequency using its memory VFO swap. When the app cannot establish a channel’s TX setup, it displays **Unknown** and requires a choice before writing. Check duplex, TX frequency and tone on the radio. [Hamlib Icom implementation](https://sources.debian.org/src/hamlib/3.0.1-1/icom/icom.c)

The **Memory name** and **Comment** fields are stored in the browser plan with no app-imposed character limit. The radio’s own memory name still has its 9-character front-panel limit. Use **Save details** after editing a name or comment by itself. You can find comments using the channel search. CSV export includes names and comments, and importing an earlier CSV format preserves existing comments.

CSV import merges by channel number into the selected model’s plan. `Blank` records a known blank memory, `Unread` carries plan details for a memory the app has yet to read, and `Clear` queues a clear for confirmation. Readback and CSV capture the settings the app can see, so use the radio to verify fields outside CI-V coverage.

