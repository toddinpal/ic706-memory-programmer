import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CTCSS_PRESETS, MODELS, channelsFor, emptyChannel, exportCsv, importCsv, validateChannel } from '../channels.js';
import { FrameDecoder, MemoryRadio, SerialCiv, decodeBcd, encodeBcd, frame } from '../civ.js';
import { SimulatedPort } from '../simulator.js';

const mkIIG = MODELS['706mkiig'];
const draft = { ...emptyChannel(), rx: 146_940_000, mode: 'FM', status: 'draft' };

async function simulated(t, model, memories, portType = SimulatedPort) {
  const address = Number.parseInt(model.address, 16);
  const port = new portType(model, address, memories);
  const link = await SerialCiv.open(port, address, 9600);
  t.after(() => link.close());
  return { port, link, radio: new MemoryRadio(link, model), channels: channelsFor(model) };
}

test('legacy BCD uses big-endian memory numbers and little-endian Hertz or 100 Hz units', () => {
  assert.deepEqual(encodeBcd(15, 1, false), [0x15]);
  assert.deepEqual(encodeBcd(107, 2, false), [0x01, 0x07]);
  assert.deepEqual(encodeBcd(145_123_450, 5), [0x50, 0x34, 0x12, 0x45, 0x01]);
  assert.deepEqual(encodeBcd(600_000 / 100, 3), [0x00, 0x60, 0x00]);
  assert.equal(decodeBcd([0x50, 0x34, 0x12, 0x45, 0x01]), 145_123_450);
  assert.throws(() => decodeBcd([0xff]), /invalid BCD/);
});

test('decoder accepts fragmented frames and recovers after a bus collision', () => {
  const decoder = new FrameDecoder();
  const reply = frame(0xe0, 0x58, [0x03, 0xff]);
  assert.deepEqual(decoder.push([0xfe, 0xfe, 0xe0, 0xfc, 0xfc, ...reply.slice(0, 4)]), []);
  assert.deepEqual(decoder.push(reply.slice(4)), [[0xe0, 0x58, 0x03, 0xff]]);
});

test('model maps cover regular, scan and documented call channels', () => {
  const [original, mkii, mkiig] = Object.values(MODELS).map(channelsFor);
  assert.deepEqual(original.slice(99).map(channel => channel.number), [100, 101, null]);
  assert.deepEqual(mkii.slice(99).map(channel => channel.number), [100, 101, 102]);
  assert.deepEqual(mkiig.slice(99).map(channel => channel.number), [100, 101, 102, 103, 104, 105, 106, 107]);
  assert.throws(() => validateChannel({ ...draft, status: 'clear' }, mkiig[99], mkIIG), /regular memories/);
});

test('older radios write offsets as split and keep uncertain readback explicit', async t => {
  for (const model of [MODELS['706'], MODELS['706mkii']]) {
    const { port, radio, channels } = await simulated(t, model);
    await radio.probe();
    const channel = channels[14];
    assert.deepEqual(await radio.read(channel), { rx: null, status: 'blank' });
    await radio.write(channel, { ...draft, duplex: 'minus', offset: 600_000 });
    assert.equal(port.memories[15].tx, 146_340_000);
    assert.equal((await radio.read(channel)).duplex, 'unknown');
    await radio.write(channel, { status: 'clear' });
    assert.equal(port.memories[15], undefined);
  }
});

test('MkIIG writes native magnitudes, tone switches, and a split above 5 MHz', async t => {
  const { port, radio, channels } = await simulated(t, mkIIG);
  await radio.probe();
  await radio.write(channels[0], { ...draft, filter: 1, duplex: 'minus', offset: 600_000, toneMode: 'tsql' });
  assert.equal(port.memories[1].duplex, 'minus');
  assert.equal((await radio.read(channels[0])).offset, 600_000);
  assert.equal((await radio.read(channels[0])).toneMode, 'tsql');

  const c2 = channels.at(-1);
  await radio.write(c2, { ...draft, rx: 442_100_000, duplex: 'plus', offset: 5_200_000 });
  const read = await radio.read(c2);
  assert.equal(read.duplex, 'split');
  assert.equal(read.tx, 447_300_000);
  assert.equal(port.swapped, false);
});

test('MkIIG stores 70 cm repeater pairs as native 5 MHz negative duplex with their preset tones', async t => {
  const presets = {
    58: { ...draft, rx: 446_000_000, toneMode: 'tone', toneHz: '88.5' },
    62: { ...draft, rx: 446_000_000, toneMode: 'tone', toneHz: '100.0' }
  };
  const { radio, channels, port } = await simulated(t, mkIIG, presets);
  for (const [id, rx, tonePreset] of [[1, 448_900_000, '62'], [6, 448_800_000, '58']]) {
    const channel = channels[id - 1];
    await radio.write(channel, { ...draft, rx, duplex: 'minus', offset: 5_000_000, toneMode: 'tone', tonePreset });
    const saved = port.memories[id];
    assert.deepEqual([saved.rx, saved.duplex, saved.offset, saved.tx], [rx, 'minus', 5_000_000, null]);
    assert.equal(saved.toneHz, presets[tonePreset].toneHz);
    assert.equal((await radio.read(channel)).offset, 5_000_000);
  }
});

test('an incorrect staged native offset leaves the existing memory intact', async t => {
  class ClampedOffsetPort extends SimulatedPort {
    reply(payload) {
      return super.reply(payload[0] === 0x0d ? [0x0d, ...encodeBcd(40_000, 3)] : payload);
    }
  }
  const previous = { ...draft, rx: 448_900_000, duplex: 'split', tx: 443_900_000 };
  const { radio, channels, port } = await simulated(t, mkIIG, { 1: previous }, ClampedOffsetPort);
  await assert.rejects(radio.write(channels[0], { ...previous, duplex: 'minus', offset: 5_000_000 }), /VFO offset magnitude/);
  assert.deepEqual(port.memories[1], previous);
});

test('preset copy takes TX CTCSS from radio memory on the legacy split and MkIIG offset paths', async t => {
  for (const model of Object.values(MODELS)) {
    const source = { ...draft, rx: 146_520_000, toneMode: 'tone', toneHz: '100.0' };
    const { radio, channels, port } = await simulated(t, model, { 2: source });
    await radio.write(channels[0], {
      ...draft, duplex: 'minus', offset: 600_000, toneMode: 'tone', toneHz: '123.0', tonePreset: '2'
    });
    assert.equal(port.memories[1].rx, draft.rx);
    assert.equal(port.memories[1].toneHz, '100.0');
    assert.equal(port.memories[1].toneMode, 'tone');
    if (!model.advanced) assert.equal(port.memories[1].tx, 146_340_000);
    else assert.equal(port.memories[1].offset, 600_000);
    assert.deepEqual(port.memories[2], source);
  }
});

test('MkIIG copies a tone to the split TX side and keeps the destination frequency and filter', async t => {
  const { radio, channels, port } = await simulated(t, mkIIG, {
    2: { ...draft, rx: 146_520_000, toneMode: 'tone', toneHz: '88.5' }
  });
  await radio.write(channels[0], { ...draft, rx: 442_100_000, mode: 'FM', filter: 2, duplex: 'split',
    tx: 447_100_000, toneMode: 'tone', tonePreset: '2' });
  assert.equal(port.memories[1].tx, 447_100_000);
  assert.equal(port.memories[1].toneHz, '88.5');
  assert.equal((await radio.read(channels[0])).filter, 2);
});

test('MkIIG copies a 70 cm preset into a 2 m memory with a native negative offset', async t => {
  const source = { ...draft, rx: 446_000_000, toneMode: 'tone', toneHz: '100.0' };
  const { radio, channels, port } = await simulated(t, mkIIG, { 62: source });
  const destination = channels[1];
  await radio.write(destination, { ...draft, rx: 146_700_000, duplex: 'minus', offset: 600_000, toneMode: 'tone', tonePreset: '62' });
  const read = await radio.read(destination);
  assert.deepEqual([read.rx, read.mode, read.offset, read.toneMode], [146_700_000, 'FM', 600_000, 'tone']);
  assert.equal(port.memories[2].duplex, 'minus');
  assert.equal(port.memories[2].toneHz, '100.0');
  assert.deepEqual(port.memories[62], source);
});

test('the guided tone bank matches the CSV slot for every tone', async () => {
  const file = await readFile(new URL('../IC-706MKIIG-CTCSS-presets-50-99.csv', import.meta.url), 'utf8');
  const rows = importCsv(file, channelsFor(mkIIG), mkIIG);
  assert.equal(Object.keys(CTCSS_PRESETS).length, 50);
  assert.deepEqual(CTCSS_PRESETS, Object.fromEntries(Object.entries(rows).map(([id, row]) => [id, row.toneHz])));
  assert.deepEqual(CTCSS_PRESETS, Object.fromEntries(Object.entries(rows).map(([id, row]) => [id, row.name])));
});

test('guided setup saves the manually staged tone into the assigned slot, then the preset can be copied', async t => {
  const { radio, channels, port } = await simulated(t, mkIIG);
  const destination = channels[61];
  const preset = { ...draft, rx: 446_000_000, toneMode: 'tone', toneHz: CTCSS_PRESETS[62] };
  assert.deepEqual(await radio.prepareTonePreset(destination, preset), { occupiedHz: null });
  assert.equal(port.inMemory, false);
  assert.equal(port.active, 0);
  assert.equal(port.split, false);
  port.setVfoTone(preset.toneHz);
  // A different selected channel must never receive the guided write.
  port.channel = channels[60];
  await radio.saveTonePreset(destination, preset);
  assert.equal(port.memories[61], undefined);
  assert.equal(port.memories[62].toneHz, '100.0');
  assert.equal(port.memories[62].duplex, 'simplex');
  assert.equal((await radio.read(destination)).toneMode, 'tone');
  await radio.write(channels[0], { ...preset, rx: 442_100_000, duplex: 'plus', offset: 5_000_000, tonePreset: '62' });
  assert.equal(port.memories[1].toneHz, '100.0');
});

test('guided setup protects populated memories, including ones filled after preparation', async t => {
  const occupied = { ...draft, rx: 146_520_000 };
  const { radio, channels, port } = await simulated(t, mkIIG, { 50: occupied });
  const preset = { ...draft, rx: 446_000_000, toneMode: 'tone' };
  const [first, second] = channels.slice(49, 51);
  assert.deepEqual(await radio.prepareTonePreset(first, preset), { occupiedHz: occupied.rx });
  assert.deepEqual(port.memories[50], occupied);
  await radio.prepareTonePreset(second, preset);
  port.memories[51] = { ...occupied };
  await assert.rejects(radio.saveTonePreset(second, preset), /Memory 51 is occupied/);
  assert.deepEqual(port.memories[51], occupied);
  await radio.prepareTonePreset(first, preset, true);
  port.setVfoTone(CTCSS_PRESETS[50]);
  await radio.saveTonePreset(first, preset, true);
  assert.equal(port.memories[50].toneHz, '67.0');
});

test('guided setup does not save a VFO with FM-T disabled', async t => {
  const { radio, channels, port } = await simulated(t, mkIIG);
  const destination = channels[49];
  const preset = { ...draft, rx: 446_000_000, toneMode: 'tone' };
  await radio.prepareTonePreset(destination, preset);
  port.vfos[0].toneMode = 'off';
  await assert.rejects(radio.saveTonePreset(destination, preset), /Enable FM-T/);
  assert.equal(port.memories[50], undefined);
});

test('an invalid preset fails before overwriting any destination memory', async t => {
  const previous = { ...draft, rx: 146_520_000 };
  const { radio, channels, port } = await simulated(t, mkIIG, {
    1: previous,
    3: { ...draft, mode: 'AM' },
    5: { ...draft, toneMode: 'off' }
  });
  for (const [preset, reason] of [['1', /different regular memory/], ['2', /blank/], ['3', /FM memory/],
    ['5', /FM-T/], ['1A', /different regular memory/]]) {
    await assert.rejects(radio.write(channels[0], { ...draft, toneMode: 'tone', tonePreset: preset }), reason);
    assert.deepEqual(port.memories[1], previous);
  }
});

test('an acknowledged preset transfer must put its frequency and mode into the VFO', async t => {
  class SkippedTransferPort extends SimulatedPort {
    reply(payload) {
      return payload[0] === 0x0a ? [0xfb] : super.reply(payload);
    }
  }
  const source = { ...draft, rx: 146_520_000, toneMode: 'tone', toneHz: '100.0' };
  const { radio, channels, port } = await simulated(t, MODELS['706'], { 2: source }, SkippedTransferPort);
  await assert.rejects(radio.write(channels[0], { ...draft, toneMode: 'tone', tonePreset: '2' }), /different receive frequency/);
  assert.equal(port.memories[1], undefined);
  assert.deepEqual(port.memories[2], source);
});

test('a failed staging check leaves the destination memory intact', async t => {
  class MisTunedPort extends SimulatedPort {
    reply(payload) {
      if (payload[0] === 0x05) return super.reply([0x05, ...encodeBcd(146_500_000, 5)]);
      return super.reply(payload);
    }
  }
  const previous = { ...draft, rx: 146_520_000 };
  const { radio, channels, port } = await simulated(t, mkIIG, { 1: previous }, MisTunedPort);
  await assert.rejects(radio.write(channels[0], draft), /different receive frequency/);
  assert.deepEqual(port.memories[1], previous);
});

test('a timeout blocks future commands so a stale ACK cannot confirm another write', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { link } = await simulated(t, mkIIG);
  const command = link.request([0x08], [0x08]);
  t.mock.timers.tick(1601);
  await assert.rejects(command, /No response/);
  link.receive(0xe0, 0x58, [0xfb]);
  await assert.rejects(link.request([0x09]), /Reconnect/);
});

test('CSV preserves exact frequencies, local fields, unknown duplex, blanks and queued clears', () => {
  const channels = channelsFor(mkIIG);
  const csv = exportCsv(channels, {
    1: { ...draft, name: 'Front Range, "RPT"', comment: 'First line, with "quotes"\nSecond line', rx: 146_940_001, toneMode: 'tsql', toneHz: '100.0', squelchHz: '123.0', scanSelection: 'yes' },
    2: { ...draft, duplex: 'unknown', offset: 600_000, status: 'read' },
    3: { ...emptyChannel(), comment: 'Leave this spare', status: 'blank' },
    4: { ...emptyChannel(), status: 'clear' },
    5: { ...emptyChannel(), comment: 'Check this slot later' }
  });
  const imported = importCsv(csv, channels, mkIIG);
  assert.equal(imported[1].name, 'Front Range, "RPT"');
  assert.equal(imported[1].comment, 'First line, with "quotes"\nSecond line');
  assert.equal(imported[1].rx, 146_940_001);
  assert.equal(imported[1].toneHz, '100.0');
  assert.equal(imported[1].squelchHz, '123.0');
  assert.equal(imported[1].scanSelection, 'yes');
  assert.equal(imported[2].status, 'read');
  assert.equal(imported[2].offset, 600_000);
  assert.equal(imported[3].status, 'blank');
  assert.equal(imported[3].comment, 'Leave this spare');
  assert.equal(imported[4].status, 'clear');
  assert.equal(imported[5].status, 'unread');
  assert.equal(imported[5].comment, 'Check this slot later');
  assert.throws(() => importCsv(csv + '"1","unterminated', channels, mkIIG), /Invalid CSV quoting/);
});

test('CSV stores preset slot references and still imports the previous format', () => {
  const channels = channelsFor(mkIIG);
  const csv = exportCsv(channels, { 1: { ...draft, toneMode: 'tone', tonePreset: '2' } });
  assert.equal(importCsv(csv, channels, mkIIG)[1].tonePreset, '2');
  const previous = csv.replace(',Comment', '').replace(',"2",""\r\n', ',"2"\r\n');
  const oldest = previous.replace(',TX CTCSS Preset', '').replace(',"2"\r\n', '\r\n');
  const existing = { 1: { comment: 'Existing comment' } };
  assert.equal(importCsv(previous, channels, mkIIG, existing)[1].tonePreset, '2');
  assert.equal(importCsv(previous, channels, mkIIG, existing)[1].comment, 'Existing comment');
  assert.equal(importCsv(oldest, channels, mkIIG, existing)[1].tonePreset, '');
  assert.equal(importCsv(csv, channels, mkIIG, existing)[1].comment, '');
  assert.throws(() => importCsv(csv.replace(',"2",""\r\n', ',"1",""\r\n'), channels, mkIIG), /different regular memory/);
});
