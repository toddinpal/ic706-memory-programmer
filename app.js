import {
  BANDS, CTCSS_PRESETS, DUPLEX, MODELS, MODES, SCAN_SELECTION, TONES, bandOf, channelsFor, emptyChannel, exportCsv, importCsv,
  mhz, parseMHz, resolveTonePreset, supportsTonePreset, txFrequency, usesNativeOffset, usesSplit, validateChannel
} from './channels.js';
import { MemoryRadio, RejectedCommand, SerialCiv } from './civ.js';
import { SimulatedPort, demoMemories } from './simulator.js';

const $ = id => document.getElementById(id);
const field = name => $('channel-form').elements.namedItem(name);
const statusNames = { unread: 'Unread', read: 'Read', blank: 'Blank', draft: 'Draft', clear: 'Clear queued', written: 'Written' };
const labels = { regular: 'Regular memory', edge: 'Scan edge', call: 'Call channel' };
const pending = row => ['draft', 'clear'].includes(row?.status);
const displayId = channel => channel.type === 'regular' ? channel.id.padStart(2, '0') : channel.id;
const radioUnavailable = () => !radio || link.unusable;
const ui = {
  model: $('model'), address: $('address'), baud: $('baud'), connect: $('connect'), demo: $('demo'),
  readOne: $('read-one'), readAll: $('read-all'), writeOne: $('write-one'), writeAll: $('write-all')
};

let model;
let channels;
let rows;
let selected;
let link;
let radio;
let simulation = false;
let busy = false;
let stop = false;
let editing = false;
let baseForm;
let preparedTone = null;
let toneConflict = null;

function status(message, kind = 'neutral') {
  $('operation-message').textContent = message;
  $('operation').dataset.kind = kind;
}

function storeRows() {
  if (simulation) return;
  try {
    localStorage.setItem(`ic706-plan-${ui.model.value}`, JSON.stringify(rows));
  } catch {
    status('Browser storage is unavailable. Export CSV to keep your channel plan.', 'error');
  }
}

function namePresetBank(plan) {
  for (const [id, tone] of Object.entries(CTCSS_PRESETS)) {
    plan[id] = { ...emptyChannel(), ...plan[id], name: tone };
  }
}

function loadModel() {
  model = MODELS[ui.model.value];
  channels = channelsFor(model);
  ui.address.value = model.address;
  const planKey = `ic706-plan-${ui.model.value}`;
  const presetNamesKey = `${planKey}-ctcss-names`;
  rows = {};
  try {
    rows = JSON.parse(localStorage.getItem(planKey)) || {};
    if (model.advanced && !localStorage.getItem(presetNamesKey)) {
      namePresetBank(rows);
      localStorage.setItem(planKey, JSON.stringify(rows));
      localStorage.setItem(presetNamesKey, '1');
    }
  } catch {
    if (model.advanced) namePresetBank(rows);
  }
  try {
    const [address, baud] = JSON.parse(localStorage.getItem(`ic706-link-${ui.model.value}`)) || [];
    if (address) ui.address.value = address;
    if (baud) ui.baud.value = baud;
  } catch { /* Use the current link defaults when saved settings are unavailable. */ }
  selected = channels[0];
  render();
}

function setupOptions(element, values) {
  for (const [value, text] of values) element.add(new Option(text, value));
}

setupOptions(field('mode'), MODES.map(mode => [mode, mode]));
setupOptions(field('duplex'), Object.entries(DUPLEX));
setupOptions(field('toneMode'), Object.entries(TONES));
setupOptions(field('scanSelection'), Object.entries(SCAN_SELECTION));
setupOptions($('band-filter'), BANDS.map(band => [band, band]));

const current = () => rows[selected.id] || emptyChannel();
const drafts = () => channels.filter(channel => channel.number != null && pending(rows[channel.id]));

function badge(element, key) {
  element.className = 'badge';
  element.dataset.status = key;
  element.textContent = statusNames[key];
}

function txSummary(row) {
  if (row.rx == null) return '—';
  if (row.duplex === 'unknown' && row.offset) return `? ${mhz(row.offset)}`;
  if (row.duplex === 'plus' || row.duplex === 'minus') return `${row.duplex === 'plus' ? '+' : '−'}${mhz(row.offset)}`;
  if (row.duplex === 'split') return mhz(row.tx) || 'Split';
  return DUPLEX[row.duplex];
}

function renderTable() {
  const query = $('search').value.trim().toLowerCase();
  const band = $('band-filter').value;
  const view = $('view-filter').value;
  const list = document.createDocumentFragment();
  let shown = 0;
  let filled = 0;
  for (const channel of channels) {
    const row = rows[channel.id] || emptyChannel();
    const rowBand = bandOf(row.rx) || channel.band || '';
    if (row.rx != null && row.status !== 'clear') filled++;
    if (band && band !== rowBand) continue;
    if (view === 'populated' && (row.rx == null || row.status === 'clear')) continue;
    if (view === 'pending' && !pending(row)) continue;
    if (view === 'special' && channel.type === 'regular') continue;
    const words = `${displayId(channel)} ${row.name} ${row.comment ?? ''} ${mhz(row.rx)} ${rowBand} ${row.rx == null ? '' : row.mode}`;
    if (query && !words.toLowerCase().includes(query)) continue;
    shown++;
    const tr = document.createElement('tr');
    tr.dataset.id = channel.id;
    const isSelected = selected.id === channel.id;
    tr.dataset.selected = isSelected;
    const button = document.createElement('button');
    button.className = 'channel-button';
    button.type = 'button';
    button.textContent = displayId(channel);
    button.setAttribute('aria-label', `Edit channel ${channel.id}`);
    if (isSelected) button.setAttribute('aria-current', 'true');
    tr.insertCell().append(button);
    const values = [row.name || '—', mhz(row.rx) || '—', rowBand || '—', row.rx == null ? '—' : row.mode, txSummary(row)];
    for (const value of values) tr.insertCell().textContent = value;
    const pill = document.createElement('span');
    badge(pill, row.status);
    tr.insertCell().append(pill);
    list.append(tr);
  }
  if (!shown) {
    const tr = document.createElement('tr');
    tr.className = 'empty-row';
    const cell = tr.insertCell();
    cell.colSpan = 7;
    cell.textContent = 'No channels match these filters.';
    list.append(tr);
  }
  $('channel-rows').replaceChildren(list);
  $('channel-count').textContent = `${model.name} · ${channels.length} channels · ${filled} populated`;
  $('shown-count').textContent = `${shown} shown`;
}

function formRow() {
  const duplex = field('duplex').value;
  const shift = field('shift').disabled ? null : parseMHz(field('shift').value, 'Offset or TX frequency');
  const toneFields = selected.type !== 'edge' && field('mode').value === 'FM';
  return {
    ...current(), name: field('name').value.trim(), comment: field('comment').value, rx: parseMHz(field('rx').value, 'RX frequency'),
    mode: field('mode').value, filter: field('filter').value === '' ? null : Number(field('filter').value), duplex,
    offset: duplex === 'split' || duplex === 'simplex' ? null : duplex === 'unknown' ? current().offset : shift,
    tx: duplex === 'split' ? shift : null,
    toneMode: toneFields ? field('toneMode').value : '',
    toneHz: toneFields ? field('toneHz').value.trim() : '',
    tonePreset: toneFields && supportsTonePreset(selected) ? field('tonePreset').value : '',
    squelchHz: toneFields ? field('squelchHz').value.trim() : '',
    scanSelection: selected.type === 'regular' ? field('scanSelection').value : '',
    status: 'draft'
  };
}

function syncFields() {
  const edge = selected.type === 'edge';
  const fm = field('mode').value === 'FM';
  const receiveOnly = field('mode').value === 'WFM';
  const duplex = field('duplex');
  if (edge || receiveOnly) duplex.value = 'simplex';
  duplex.disabled = edge || receiveOnly;
  const shifted = ['minus', 'plus', 'split'].includes(duplex.value);
  field('shift').disabled = !shifted;
  $('shift-title').textContent = duplex.value === 'split' ? 'TX frequency' : 'Offset';
  const showPreset = fm && supportsTonePreset(selected);
  const preset = showPreset ? field('tonePreset').value : '';
  $('preset-field').hidden = !showPreset;
  field('tonePreset').disabled = !showPreset;
  field('toneMode').disabled = edge || !fm || Boolean(preset);
  if (preset) field('toneMode').value = 'tone';
  field('filter').options[0].textContent = preset ? 'Use preset filter' : 'Radio default';
  $('tx-tone-label').textContent = preset ? 'Hz · Note' : 'Hz · Front panel';
  field('toneHz').disabled = edge || !fm;
  field('squelchHz').disabled = edge || !fm;
  field('scanSelection').disabled = selected.type !== 'regular';
  let row;
  try { row = formRow(); } catch { /* The save action reports incomplete input. */ }
  $('edit-band').textContent = bandOf(row?.rx) || selected.band || '—';
  let hint = 'Names and CTCSS frequencies can be set on the radio’s front panel.';
  if (edge) hint = 'Scan edges store one frequency and mode.';
  else if (selected.number == null) hint = 'The original IC-706 call channel is programmed from its front panel.';
  else if (duplex.value === 'unknown') {
    hint = current().offset ? `Radio reported a ${mhz(current().offset)} MHz offset magnitude. Confirm duplex direction on the radio.`
      : 'Confirm the radio’s duplex setting before writing this channel.';
  } else if (row && shifted && txFrequency(row) != null) {
    const method = usesNativeOffset(row, model) ? 'duplex offset' : usesSplit(row, model) ? 'split memory' : '';
    hint = `TX ${mhz(txFrequency(row))} MHz · ${method}.`;
    if (!preset && (row.toneHz || row.squelchHz || (!model.advanced && row.toneMode))) hint += ' Set the tone on the radio.';
  } else if (!model.advanced && fm) hint = 'Set FM tone mode and frequency on the radio’s front panel.';
  if (preset) {
    const tx = row && shifted ? txFrequency(row) : null;
    hint = `${tx == null ? '' : `TX ${mhz(tx)} MHz. `}Uses the TX tone stored in memory ${preset}. Verify the exact tone on the radio.`;
  }
  $('edit-hint').textContent = hint;
}

const editorFields = ['name', 'comment', 'rx', 'mode', 'filter', 'duplex', 'shift', 'toneMode', 'toneHz', 'tonePreset', 'squelchHz', 'scanSelection'];
const planDetailsOnly = changes => changes.every(name => name === 'name' || name === 'comment');
const changedEditorFields = () => editorFields.filter((name, index) => field(name).value !== baseForm[index]);

function renderTonePresets(value) {
  const picker = field('tonePreset');
  picker.replaceChildren(new Option('No preset', ''));
  const known = document.createElement('optgroup');
  known.label = 'FM memories in the channel plan';
  const unread = document.createElement('optgroup');
  unread.label = 'Other memory slots';
  for (const channel of channels) {
    if (!supportsTonePreset(channel) || channel.id === selected.id) continue;
    const row = rows[channel.id];
    const inPlan = row?.rx != null && row.mode === 'FM' && row.status !== 'clear';
    if (!inPlan && row && row.status !== 'unread' && channel.id !== value) continue;
    const tone = inPlan && row.toneHz ? ` · ${row.toneHz} Hz (plan)` : '';
    const name = row?.name && (!tone || row.name !== row.toneHz) ? ` · ${row.name}` : '';
    const group = inPlan ? known : unread;
    group.append(new Option(`${displayId(channel)}${name}${tone}`, channel.id));
  }
  for (const group of [known, unread]) if (group.children.length) picker.append(group);
  picker.value = value ?? '';
}

function renderEditor() {
  const row = current();
  $('edit-title').textContent = `Channel ${displayId(selected)}`;
  $('edit-subtitle').textContent = labels[selected.type];
  badge($('edit-status'), row.status);
  field('name').value = row.name;
  field('comment').value = row.comment ?? '';
  field('rx').value = mhz(row.rx);
  field('mode').value = row.mode;
  field('filter').value = row.filter ?? '';
  field('duplex').value = row.duplex;
  field('shift').value = mhz(row.duplex === 'split' ? row.tx : row.offset);
  field('toneMode').value = row.toneMode;
  field('toneHz').value = row.toneHz;
  renderTonePresets(row.tonePreset);
  field('squelchHz').value = row.squelchHz ?? '';
  field('scanSelection').value = row.scanSelection ?? '';
  $('stage-clear').textContent = row.status === 'clear' ? 'Undo clear' : 'Stage clear';
  $('save').textContent = 'Save draft';
  $('edit-error').hidden = true;
  syncFields();
  baseForm = editorFields.map(name => field(name).value);
  editing = false;
}

function renderControls() {
  const count = drafts().length;
  const unavailable = busy || radioUnavailable();
  $('pending-count').textContent = count ? `(${count})` : '';
  ui.model.disabled = ui.address.disabled = ui.baud.disabled = busy || Boolean(link);
  ui.connect.textContent = link && !simulation ? 'Disconnect' : 'Connect serial port';
  ui.demo.textContent = simulation ? 'Exit simulator' : 'Try simulator';
  ui.connect.disabled = busy || simulation || (!link && !navigator.serial);
  ui.demo.disabled = busy || Boolean(link && !simulation);
  ui.readOne.disabled = unavailable || selected.number == null || editing;
  ui.readAll.disabled = unavailable || editing;
  ui.writeOne.disabled = unavailable || editing || selected.number == null || !pending(current());
  ui.writeAll.disabled = unavailable || editing || !count;
  $('channel-fields').disabled = busy;
  $('stage-clear').disabled = selected.type !== 'regular' || editing;
  $('save').disabled = !editing;
  $('import').disabled = busy;
  $('export').disabled = busy;
  $('tone-setup').hidden = !model.advanced;
  $('tone-setup').disabled = unavailable || editing;
  renderToneSetupControls();
  const kind = link?.unusable ? 'error' : simulation ? 'simulator' : radio ? 'connected' : 'offline';
  $('connection-state').dataset.kind = kind;
  $('connection-label').textContent = { error: 'Link interrupted', simulator: 'Simulator', connected: 'Radio connected', offline: 'Disconnected' }[kind];
}

function render() {
  renderTable();
  renderEditor();
  renderControls();
}

function confirmAction(title, message, action) {
  const dialog = $('confirm-dialog');
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = message;
  $('confirm-action').textContent = action;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
    dialog.showModal();
  });
}

async function canDiscardEdit() {
  return !editing || confirmAction('Discard unsaved edits?', 'Save your draft to keep these changes.', 'Discard edits');
}

function saveError(message) {
  $('edit-error').textContent = message;
  $('edit-error').hidden = false;
}

$('channel-form').addEventListener('input', event => {
  if (event.target === field('duplex')) {
    const old = current();
    const value = field('duplex').value;
    field('shift').value = mhz(value === 'split' ? old.tx : old.offset);
  }
  syncFields();
  const changes = changedEditorFields();
  editing = changes.length > 0;
  $('save').textContent = editing && planDetailsOnly(changes) ? 'Save details' : 'Save draft';
  $('edit-error').hidden = true;
  renderControls();
});

$('channel-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!editing || busy) return;
  try {
    const previous = current();
    let row;
    if (planDetailsOnly(changedEditorFields())) {
      row = { ...previous, name: field('name').value.trim(), comment: field('comment').value };
    } else {
      row = formRow();
      if ([row.toneHz, row.squelchHz].some(value => value && !/^\d{2,4}(\.\d)?$/.test(value))) {
        throw new Error('Enter tone frequencies in Hz, for example 100.0.');
      }
      validateChannel(row, selected, model);
      resolveTonePreset(row, selected, channels);
      const radioFields = ['rx', 'mode', 'filter', 'duplex', 'offset', 'tx'];
      if (model.advanced && row.toneMode !== 'burst') radioFields.push('toneMode');
      if (['read', 'written'].includes(previous.status) && (previous.tonePreset || '') === row.tonePreset
        && radioFields.every(key => previous[key] === row[key])) {
        row.status = previous.status;
      }
      if (row.status === 'draft' || row.toneHz !== previous.toneHz) delete row.guidedTone;
    }
    rows[selected.id] = row;
    render();
    status(`Saved channel ${selected.id} to the ${simulation ? 'simulator' : 'local channel'} plan.`, 'ok');
    storeRows();
  } catch (error) { saveError(error.message); }
});

$('stage-clear').addEventListener('click', () => {
  const previous = current();
  if (previous.status === 'clear') {
    const { beforeClear, ...row } = previous;
    rows[selected.id] = { ...row, status: beforeClear || (row.rx == null ? 'unread' : 'read') };
  } else {
    rows[selected.id] = { ...previous, status: 'clear', beforeClear: previous.status };
  }
  render();
  storeRows();
});

$('channel-rows').addEventListener('click', async event => {
  const id = event.target.closest('tr')?.dataset.id;
  if (!id || id === selected.id || busy || !await canDiscardEdit()) return;
  const keyboard = event.detail === 0;
  selected = channels.find(channel => channel.id === id);
  render();
  if (keyboard) $('channel-rows').querySelector('button[aria-current]')?.focus();
});

for (const id of ['search', 'band-filter', 'view-filter']) $(id).addEventListener('input', renderTable);

ui.model.addEventListener('change', async () => {
  const next = ui.model.value;
  ui.model.value = Object.keys(MODELS).find(key => MODELS[key] === model);
  if (!await canDiscardEdit()) return;
  ui.model.value = next;
  loadModel();
  status(`${model.name} profile selected.`);
});
ui.address.addEventListener('input', () => { ui.address.value = ui.address.value.toUpperCase(); });
$('help').addEventListener('click', () => $('help-dialog').showModal());
$('stop').addEventListener('click', () => {
  stop = true;
  $('stop').disabled = true;
  status('Stopping after the current channel finishes.', 'busy');
});

async function disconnect() {
  await link?.close();
  link = null;
  radio = null;
}

function addressValue() {
  const text = ui.address.value;
  const address = Number.parseInt(text, 16);
  if (!/^[\dA-F]{1,2}$/i.test(text) || address < 1 || address > 0x7f) throw new Error('Enter a CI-V address from 01 to 7F in hex.');
  return address;
}

async function connect(demo = false) {
  if (demo && !await canDiscardEdit()) return;
  busy = true;
  renderControls();
  try {
    if (link) {
      await disconnect();
      if (simulation) {
        simulation = false;
        $('view-filter').value = 'all';
        loadModel();
      }
      status('Disconnected.');
      return;
    }
    const address = addressValue();
    const examples = demo ? demoMemories(model) : null;
    const port = demo ? new SimulatedPort(model, address, examples) : await navigator.serial.requestPort();
    status(demo ? 'Starting simulator…' : 'Checking the radio’s CI-V response…', 'busy');
    link = await SerialCiv.open(port, address, Number(ui.baud.value), error => {
      status(error.message, 'error');
      renderControls();
    });
    radio = new MemoryRadio(link, model);
    await radio.probe();
    simulation = demo;
    if (demo) {
      rows = examples;
      if (model.advanced) namePresetBank(rows);
      selected = channels[0];
      $('search').value = '';
      $('band-filter').value = '';
      $('view-filter').value = 'populated';
      render();
    } else {
      try { localStorage.setItem(`ic706-link-${ui.model.value}`, JSON.stringify([ui.address.value, ui.baud.value])); } catch { /* Session settings remain active. */ }
    }
    status(demo ? 'Simulator connected. Sample channel plans are ready to edit and write.' : `${model.name} responded at ${ui.baud.value} baud.`, 'ok');
  } catch (error) {
    await disconnect().catch(() => { link = null; radio = null; });
    if (error.name === 'NotFoundError') status('No serial port selected.');
    else status(error.message, 'error');
  } finally {
    busy = false;
    renderControls();
  }
}

ui.connect.addEventListener('click', () => connect());
ui.demo.addEventListener('click', () => connect(true));

async function radioBatch(action, targets, bulk) {
  if (busy || radioUnavailable() || editing) return;
  const writing = action === 'Write';
  if (writing) {
    const writeIds = new Set(targets.map(channel => channel.id));
    const invalid = targets.flatMap(channel => {
      try {
        const row = rows[channel.id];
        validateChannel(row, channel, model, true);
        const preset = resolveTonePreset(row, channel, channels);
        if (preset && writeIds.has(preset.id)) {
          throw new Error(`Preset ${preset.id} is also queued in this write. Write the destination on its own.`);
        }
        return [];
      }
      catch (error) { return [`${channel.id}: ${error.message}`]; }
    });
    if (invalid.length) {
      status(`Channel ${invalid.join(' · Channel ')}`, 'error');
      return;
    }
    const count = targets.filter(channel => rows[channel.id].status === 'clear').length;
    const scope = bulk ? `${targets.length} pending channels` : `channel ${selected.id}`;
    const effects = count ? ` ${count} ${count === 1 ? 'memory will be cleared' : 'memories will be cleared'}.` : '';
    const copying = targets.some(channel => rows[channel.id].status !== 'clear' && rows[channel.id].tonePreset);
    const device = simulation ? 'the simulator' : 'the radio';
    const tone = copying ? ' TX CTCSS comes from the selected preset memory. Check the exact tone after writing.' : '';
    if (!await confirmAction(`${action} ${scope}?`, `This updates memories on ${device}.${effects}${tone} VFO settings may change. Keep the radio controls idle during the transfer.`, `Write to ${simulation ? 'simulator' : 'radio'}`)) return;
  } else if (!bulk && pending(current())) {
    if (!await confirmAction('Replace this draft?', 'Reading from the radio replaces the selected draft in the channel plan.', 'Read channel')) return;
  }

  busy = true;
  stop = false;
  const progress = $('progress');
  progress.max = Math.max(1, targets.length);
  progress.value = 0;
  progress.hidden = !bulk;
  $('stop').hidden = !bulk;
  $('stop').disabled = false;
  renderControls();
  let changed = 0;
  const skipped = [];
  let activeChannel;
  try {
    for (const channel of targets) {
      if (stop) break;
      activeChannel = channel;
      const previous = rows[channel.id] || emptyChannel();
      status(`${writing ? 'Writing' : 'Reading'} channel ${channel.id}${bulk ? ` · ${progress.value + 1} of ${targets.length}` : ''}…`, 'busy');
      try {
        const result = writing ? await radio.write(channel, previous) : await radio.read(channel);
        if (result.status === 'blank') rows[channel.id] = { ...emptyChannel(), name: previous.name, comment: previous.comment ?? '', status: 'blank' };
        else if (writing) rows[channel.id] = { ...previous, ...result };
        else rows[channel.id] = {
          ...emptyChannel(), name: previous.name, comment: previous.comment ?? '', toneHz: previous.toneHz,
          squelchHz: previous.squelchHz, scanSelection: previous.scanSelection, ...result,
          tonePreset: result.mode === 'FM' && (!result.toneMode || result.toneMode === 'tone') ? previous.tonePreset || '' : '',
          toneMode: result.toneMode || previous.toneMode,
          guidedTone: previous.guidedTone && result.rx === previous.rx && result.mode === 'FM' && result.toneMode === 'tone'
        };
        changed++;
      } catch (error) {
        if (writing || !bulk || !(error instanceof RejectedCommand)) throw error;
        skipped.push(channel.id);
      }
      progress.value++;
      if (bulk && progress.value % 8 === 0) {
        renderTable();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    let message = `${action === 'Write' ? 'Wrote' : 'Read'} ${changed} ${changed === 1 ? 'channel' : 'channels'}.`;
    if (stop) message = `Stopped. ${message}`;
    if (skipped.length) message += ` Radio rejected ${skipped.join(', ')}.`;
    if (writing && changed) message += ' Check duplex and any front-panel settings on the radio.';
    if (!writing && bulk && !targets.length) message += ' Pending drafts were kept.';
    status(message, skipped.length ? 'error' : 'ok');
  } catch (error) {
    const completed = bulk ? ` ${changed} completed.` : '';
    status(`Channel ${activeChannel.id}: ${error.message}${completed}${writing ? ' Inspect this memory before retrying.' : ''}`, 'error');
  } finally {
    busy = false;
    progress.hidden = $('stop').hidden = true;
    render();
    if (changed) storeRows();
  }
}

ui.readOne.addEventListener('click', () => radioBatch('Read', [selected], false));
ui.readAll.addEventListener('click', () => radioBatch('Read', channels.filter(channel => channel.number != null && !pending(rows[channel.id])), true));
ui.writeOne.addEventListener('click', () => radioBatch('Write', [selected], false));
ui.writeAll.addEventListener('click', () => radioBatch('Write', drafts(), true));

const toneSetupDialog = $('tone-setup-dialog');
const toneSetupChannel = $('tone-setup-channel');
const toneSetupFrequency = $('tone-setup-frequency');
const toneSetupAction = $('tone-setup-action');
const tonePresetSaved = id => rows[id]?.guidedTone && rows[id].toneHz === CTCSS_PRESETS[id]
  && ['written', 'read'].includes(rows[id].status);

function toneSetupMessage(message, kind = 'neutral') {
  $('tone-setup-message').textContent = message;
  $('tone-setup-message').dataset.kind = kind;
}

function renderToneSetupChoices(id) {
  const presets = Object.entries(CTCSS_PRESETS);
  toneSetupChannel.replaceChildren(...presets.map(([number, tone]) =>
    new Option(`${number} · ${tone} Hz${tonePresetSaved(number) ? ' · Saved' : ''}`, number)));
  toneSetupChannel.value = id;
  const saved = presets.filter(([number]) => tonePresetSaved(number)).length;
  $('tone-setup-progress').value = saved;
  $('tone-setup-count').textContent = `${saved} of ${presets.length} saved`;
}

function renderToneSetupControls() {
  if (!toneSetupDialog.open) return;
  const id = toneSetupChannel.value;
  $('tone-setup-close').disabled = busy;
  toneSetupChannel.disabled = busy;
  toneSetupFrequency.disabled = busy || Boolean(preparedTone);
  toneSetupAction.disabled = busy || radioUnavailable();
  toneSetupAction.textContent = preparedTone ? 'Save preset' : toneConflict ? 'Review replacement…' : `Prepare memory ${id}`;
  $('tone-setup-instructions').hidden = !preparedTone || simulation;
  $('tone-setup-hz').textContent = `${CTCSS_PRESETS[id]} Hz`;
}

function resetToneSetupStep() {
  preparedTone = null;
  toneConflict = null;
  toneSetupMessage('Prepare the selected memory to check it and put the radio on VFO A.');
  renderToneSetupControls();
}

$('tone-setup').addEventListener('click', () => {
  if (busy || radioUnavailable() || editing || !model.advanced) return;
  const ids = Object.keys(CTCSS_PRESETS);
  const previous = ids.find(tonePresetSaved);
  toneSetupFrequency.value = previous ? mhz(rows[previous].rx) : '446.000';
  renderToneSetupChoices(ids.find(id => !tonePresetSaved(id)) || ids[0]);
  toneSetupDialog.showModal();
  resetToneSetupStep();
});

toneSetupChannel.addEventListener('change', resetToneSetupStep);
toneSetupFrequency.addEventListener('input', resetToneSetupStep);
$('tone-setup-close').addEventListener('click', () => { if (!busy) toneSetupDialog.close(); });
toneSetupDialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });

async function prepareGuidedTone(id, replace = false, prefix = '') {
  const channel = channels.find(item => item.id === id);
  const row = { ...emptyChannel(), rx: parseMHz(toneSetupFrequency.value, 'Preset frequency'), toneMode: 'tone', toneHz: CTCSS_PRESETS[id] };
  validateChannel(row, channel, model, true);
  if (!replace && pending(rows[id])) {
    toneConflict = `Saving this preset will replace the pending changes for memory ${id} in the channel plan and any contents on the radio.`;
  } else {
    toneSetupMessage(`${prefix}Checking memory ${id}…`);
    const { occupiedHz } = await radio.prepareTonePreset(channel, row, replace);
    if (occupiedHz != null) {
      toneConflict = `Memory ${id} already contains ${mhz(occupiedHz)} MHz. You can replace it or select another memory.`;
    } else {
      preparedTone = { channel, row, replace };
      toneSetupMessage(`${prefix}${simulation ? `Save preset to simulate setting ${row.toneHz} Hz.` : `VFO A is ready at ${mhz(row.rx)} MHz.`}`);
      return;
    }
  }
  toneSetupMessage(`${prefix}${toneConflict}`);
}

toneSetupAction.addEventListener('click', async () => {
  if (busy || radioUnavailable()) return;
  const id = toneSetupChannel.value;
  const replace = Boolean(toneConflict);
  if (replace && !await confirmAction(`Replace memory ${id}?`, toneConflict, 'Prepare replacement')) return;
  const ready = preparedTone;
  preparedTone = toneConflict = null;
  busy = true;
  renderControls();
  let saved = '';
  try {
    if (!ready) {
      await prepareGuidedTone(id, replace);
      return;
    }

    const { channel, row } = ready;
    toneSetupMessage(`Saving memory ${id}…`);
    if (simulation) link.port.setVfoTone(row.toneHz);
    await radio.saveTonePreset(channel, row, ready.replace);
    rows[id] = { ...row, name: row.toneHz, comment: rows[id]?.comment ?? '', status: 'written', guidedTone: true };
    saved = `Saved memory ${id} with the ${row.toneHz} Hz label.`;
    status(saved, 'ok');
    storeRows();
    render();

    const next = Object.keys(CTCSS_PRESETS).find(number => Number(number) > Number(id) && !tonePresetSaved(number));
    renderToneSetupChoices(next || id);
    if (next) await prepareGuidedTone(next, false, `${saved} `);
    else toneSetupMessage(saved, 'ok');
  } catch (error) {
    toneSetupMessage(`${saved ? `${saved} ` : ''}${error.message}`, 'error');
  } finally {
    busy = false;
    renderControls();
  }
});

$('export').addEventListener('click', () => {
  const file = new Blob([exportCsv(channels, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${model.name.toLowerCase()}${simulation ? '-simulator' : ''}-memories.csv`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file || busy || !await canDiscardEdit()) return;
  try {
    const imported = importCsv(await file.text(), channels, model, rows);
    const ids = Object.keys(imported);
    if (ids.some(id => rows[id] && (rows[id].status !== 'unread' || (rows[id].comment ?? '') !== imported[id].comment))) {
      if (!await confirmAction('Import channel plan?', 'Imported channels replace matching entries in the open plan.', 'Import CSV')) return;
    }
    Object.assign(rows, imported);
    render();
    status(`Imported ${ids.length} ${ids.length === 1 ? 'channel' : 'channels'} into the plan.`, 'ok');
    storeRows();
  } catch (error) { status(error.message, 'error'); }
});

loadModel();
if (!navigator.serial) status('Serial connection requires desktop Chrome or Edge on localhost or HTTPS. The simulator is available.');
