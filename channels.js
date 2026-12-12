const earlyChannels = [
  ['P1', 100, 'edge'], ['P2', 101, 'edge']
];
const laterChannels = [
  ...['1A', '1B', '2A', '2B', '3A', '3B'].map((label, index) => [label, 100 + index, 'edge']),
  ['C1', 106, 'call', '2 m'], ['C2', 107, 'call', '70 cm']
];

export const MODELS = {
  '706': { name: 'IC-706', address: '48', minimum: 300_000, special: [...earlyChannels, ['C', null, 'call', '2 m']] },
  '706mkii': { name: 'IC-706MKII', address: '4E', minimum: 30_000, special: [...earlyChannels, ['C', 102, 'call', '2 m']] },
  '706mkiig': { name: 'IC-706MKIIG', address: '58', minimum: 30_000, special: laterChannels, advanced: true }
};

export const MODES = ['LSB', 'USB', 'AM', 'CW', 'RTTY', 'FM', 'WFM'];
export const DUPLEX = { simplex: 'Simplex', minus: '− offset', plus: '+ offset', split: 'Split', unknown: 'Unknown' };
export const TONES = { '': 'Radio setting', off: 'Off', tone: 'Tone', tsql: 'TSQL', burst: '1750 Hz burst' };
export const CTCSS_PRESETS = Object.freeze(Object.fromEntries(
  ('67.0 69.3 71.9 74.4 77.0 79.9 82.5 85.4 88.5 91.5 '
    + '94.8 97.4 100.0 103.5 107.2 110.9 114.8 118.8 123.0 127.3 '
    + '131.8 136.5 141.3 146.2 151.4 156.7 159.8 162.2 165.5 167.9 '
    + '171.3 173.8 177.3 179.9 183.5 186.2 189.9 192.8 196.6 199.5 '
    + '203.5 206.5 210.7 218.1 225.7 229.1 233.6 241.8 250.3 254.1')
    .split(' ').map((tone, index) => [50 + index, tone])
));
export const SCAN_SELECTION = { '': 'Radio setting', yes: 'Selected', no: 'Unselected' };
export const BANDS = ['HF', '6 m', '2 m', '70 cm', 'Other'];
export const bandOf = hz => {
  if (!hz) return '';
  if (hz < 30e6) return 'HF';
  if (hz >= 50e6 && hz <= 54e6) return '6 m';
  if (hz >= 144e6 && hz <= 148e6) return '2 m';
  if (hz >= 420e6 && hz <= 450e6) return '70 cm';
  return 'Other';
};

export const channelsFor = model => [
  ...Array.from({ length: 99 }, (_, index) => ({ id: String(index + 1), number: index + 1, type: 'regular' })),
  ...model.special.map(([id, number, type, band]) => ({ id, number, type, band }))
];

export const emptyChannel = () => ({
  name: '', comment: '', rx: null, mode: 'FM', filter: null, duplex: 'simplex', offset: null, tx: null,
  toneMode: '', toneHz: '', tonePreset: '', squelchHz: '', scanSelection: '', status: 'unread'
});

export const mhz = hz => hz == null ? '' : (hz / 1e6).toFixed(6).replace(/(\.\d{3}\d*?)0+$/, '$1');

export function parseMHz(value, label) {
  const input = value.trim();
  if (!input) return null;
  if (!/^\d{1,4}(\.\d{1,6})?$/.test(input)) throw new Error(`${label} needs up to six decimal places in MHz.`);
  const [whole, fraction = ''] = input.split('.');
  return Number(whole) * 1e6 + Number(fraction.padEnd(6, '0'));
}

export function txFrequency(row) {
  if (row.duplex === 'split') return row.tx;
  if (row.rx != null && row.offset != null) {
    if (row.duplex === 'plus') return row.rx + row.offset;
    if (row.duplex === 'minus') return row.rx - row.offset;
  }
  return row.duplex === 'simplex' ? row.rx : null;
}

export function validateChannel(row, channel, model, forRadio = false) {
  if (row.status === 'clear') {
    if (channel.type !== 'regular') throw new Error('Only regular memories can be cleared.');
    return;
  }
  const inRange = hz => Number.isInteger(hz) && ((hz >= model.minimum && hz < 200e6)
    || (model.advanced && hz >= 400e6 && hz <= 470e6));
  if (row.rx == null || !inRange(row.rx)) throw new Error('Enter an RX frequency in this model’s receive range.');
  if (channel.band && bandOf(row.rx) !== channel.band) throw new Error(`${channel.id} requires a ${channel.band} frequency.`);
  if (!MODES.includes(row.mode)) throw new Error('Choose a supported mode.');
  if (row.filter != null && ![0, 1, 2].includes(row.filter)) throw new Error('Choose a supported IF filter code.');
  if (!Object.hasOwn(DUPLEX, row.duplex)) throw new Error('Choose a duplex setting.');
  if (channel.type === 'edge' && row.duplex !== 'simplex') throw new Error('Scan edges store one frequency and mode.');
  if (row.mode === 'WFM' && !['simplex', 'unknown'].includes(row.duplex)) throw new Error('WFM is receive only.');
  if (['plus', 'minus'].includes(row.duplex) && !(row.offset > 0)) throw new Error('Enter a positive offset magnitude.');
  if (['plus', 'minus', 'split'].includes(row.duplex)) {
    const tx = txFrequency(row);
    if (!inRange(tx) || (channel.band && bandOf(tx) !== channel.band)) throw new Error('Enter a TX frequency in range for this channel.');
  }
  if (forRadio && channel.number == null) throw new Error('Use the front panel for the original IC-706 call channel.');
  if (forRadio && row.duplex === 'unknown') throw new Error('Confirm the duplex setting in the editor before writing.');
}

export function usesNativeOffset(row, model) {
  const maxOffset = bandOf(row.rx) === '70 cm' && bandOf(txFrequency(row)) === '70 cm' ? 5_000_000 : 4_000_000;
  return model.advanced && row.mode === 'FM' && ['plus', 'minus'].includes(row.duplex)
    && row.offset > 0 && row.offset % 100 === 0 && row.offset <= maxOffset;
}

export function usesSplit(row, model) {
  return row.duplex === 'split' || (['plus', 'minus'].includes(row.duplex) && !usesNativeOffset(row, model));
}

export const supportsTonePreset = channel => channel.number != null && channel.type !== 'edge';

export function resolveTonePreset(row, destination, channels) {
  if (!row.tonePreset || row.status === 'clear') return null;
  if (!supportsTonePreset(destination) || row.mode !== 'FM' || row.toneMode !== 'tone') {
    throw new Error('A TX CTCSS preset requires an FM memory with Tone selected.');
  }
  const preset = channels.find(channel => channel.id === row.tonePreset);
  if (!preset || !supportsTonePreset(preset) || preset.number === destination.number) {
    throw new Error('Choose a different regular memory or call channel as the TX CTCSS preset.');
  }
  return preset;
}

const csvHeader = ['Channel', 'Name', 'Frequency', 'Mode', 'IF Filter', 'Duplex', 'Offset', 'TX Frequency', 'Tone Mode', 'Tone Hz', 'TSQL Hz', 'Scan Selection', 'Action', 'TX CTCSS Preset', 'Comment'];
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

export function exportCsv(channels, rows) {
  const lines = [csvHeader.join(',')];
  for (const { id } of channels) {
    const row = rows[id];
    if (!row || (row.rx == null && !row.name && !row.comment && !['blank', 'clear'].includes(row.status))) continue;
    let action = '';
    if (row.status === 'clear') action = 'Clear';
    else if (row.rx == null) action = row.status === 'blank' ? 'Blank' : 'Unread';
    lines.push([id, row.name, mhz(row.rx), row.mode, row.filter, row.duplex, mhz(row.offset), mhz(row.tx),
      row.toneMode, row.toneHz, row.squelchHz, row.scanSelection, action, row.tonePreset, row.comment].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

function parseCsv(text) {
  const rows = [];
  const tokens = /"((?:[^"]|"")*)"|([^",\r\n]+)|([,\r\n])/gy;
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  let row = [];
  let field = '';
  let hasField = false;
  while (tokens.lastIndex < input.length) {
    const token = tokens.exec(input);
    if (!token || (hasField && !token[3])) throw new Error('Invalid CSV quoting.');
    if (token[3]) {
      row.push(field);
      field = '';
      hasField = false;
      if (token[3] !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else {
      field = token[1] == null ? token[2] : token[1].replaceAll('""', '"');
      hasField = true;
    }
  }
  if (hasField || row.length) rows.push([...row, field]);
  return rows;
}

export function importCsv(text, channels, model, existingRows = {}) {
  const [header, ...lines] = parseCsv(text);
  const columns = header?.join(',');
  const supportedColumns = [csvHeader.length, csvHeader.length - 1, csvHeader.length - 2];
  if (!supportedColumns.some(count => columns === csvHeader.slice(0, count).join(','))) {
    throw new Error('Choose a CSV exported by the IC-706 Memory Programmer.');
  }
  const actions = { Blank: 'blank', Unread: 'unread', Clear: 'clear' };
  const imported = {};
  const byId = new Map(channels.map(channel => [channel.id, channel]));
  for (const [id, name, frequency, mode, filter, duplex, offset, tx, toneMode, toneHz, squelchHz, scanSelection, action, tonePreset = '', comment = ''] of lines) {
    try {
      const channel = byId.get(id);
      if (!channel || Object.hasOwn(imported, id)) throw new Error('Invalid or duplicate channel for this model.');
      if ((action !== '' && !Object.hasOwn(actions, action)) || !Object.hasOwn(TONES, toneMode) || !Object.hasOwn(SCAN_SELECTION, scanSelection)) {
        throw new Error('Invalid action, tone mode or scan selection.');
      }
      const status = actions[action] ?? (duplex === 'unknown' ? 'read' : 'draft');
      const row = {
        ...emptyChannel(), name, comment: header.includes('Comment') ? comment : existingRows[id]?.comment ?? '',
        rx: parseMHz(frequency, 'RX frequency'), mode, filter: filter === '' ? null : Number(filter),
        duplex, offset: parseMHz(offset, 'Offset'), tx: parseMHz(tx, 'TX frequency'), toneMode, toneHz, tonePreset, squelchHz, scanSelection, status
      };
      if (status === 'blank' || status === 'unread') {
        if (row.rx != null) throw new Error(`${action} channels must have an empty frequency.`);
      } else {
        validateChannel(row, channel, model);
        resolveTonePreset(row, channel, channels);
      }
      imported[id] = row;
    } catch (error) {
      throw new Error(`Channel ${id || '?'}: ${error.message}`);
    }
  }
  return imported;
}
