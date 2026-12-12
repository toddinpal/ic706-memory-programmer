import { CTCSS_PRESETS, MODES, channelsFor, resolveTonePreset, txFrequency, usesNativeOffset, usesSplit, validateChannel } from './channels.js';

const CONTROLLER = 0xe0;
const ACK = 0xfb;
const NAK = 0xfa;
const hex = byte => byte.toString(16).toUpperCase().padStart(2, '0');

export function encodeBcd(value, size, littleEndian = true) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= 10 ** (size * 2)) throw new Error('Value is out of BCD range.');
  const digits = String(value).padStart(size * 2, '0');
  const bytes = digits.match(/../g).map(pair => Number.parseInt(pair, 16));
  return littleEndian ? bytes.reverse() : bytes;
}

export function decodeBcd(bytes, littleEndian = true) {
  if (bytes.some(byte => (byte >> 4) > 9 || (byte & 15) > 9)) throw new Error('The radio returned invalid BCD data.');
  const ordered = littleEndian ? [...bytes].reverse() : bytes;
  return Number(ordered.map(hex).join(''));
}

export const frame = (to, from, payload) => Uint8Array.of(0xfe, 0xfe, to, from, ...payload, 0xfd);

// CI-V traffic can contain partial frames, local echo, transceive broadcasts and collision bytes.
export class FrameDecoder {
  preamble = 0;
  data = [];

  push(chunk) {
    const frames = [];
    for (const byte of chunk) {
      if (byte === 0xfe) {
        this.preamble = this.data.length ? 1 : Math.min(2, this.preamble + 1);
        this.data = [];
      } else if (this.preamble === 2) {
        if (byte === 0xfd || byte === 0xfc || this.data.length >= 128) {
          if (byte === 0xfd && this.data.length >= 3) frames.push(this.data);
          this.data = [];
          this.preamble = 0;
        } else {
          this.data.push(byte);
        }
      } else {
        this.preamble = 0;
      }
    }
    return frames;
  }
}

export class RejectedCommand extends Error {}

export class SerialCiv {
  decoder = new FrameDecoder();
  pending = null;
  unusable = false;

  static async open(port, address, baudRate, onFault = () => {}) {
    await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none' });
    try {
      await port.setSignals({ requestToSend: false, dataTerminalReady: false });
      return new SerialCiv(port, address, onFault);
    } catch (error) {
      await port.close().catch(() => {});
      throw error;
    }
  }

  constructor(port, address, onFault) {
    this.port = port;
    this.address = address;
    this.onFault = onFault;
    this.reader = port.readable.getReader();
    this.writer = port.writable.getWriter();
    this.reading = this.pump();
  }

  async pump() {
    try {
      while (!this.closing) {
        const { value, done } = await this.reader.read();
        if (done) {
          if (!this.closing) this.fault(new Error('The serial port disconnected.'));
          break;
        }
        for (const [to, from, ...payload] of this.decoder.push(value)) this.receive(to, from, payload);
      }
    } catch (error) {
      if (!this.closing) this.fault(error);
    } finally {
      this.reader.releaseLock();
    }
  }

  receive(to, from, payload) {
    const pending = this.pending;
    if (!pending || to !== CONTROLLER || from !== this.address) return;
    if (payload.length === 1 && payload[0] === NAK) {
      pending.finish(new RejectedCommand(`The radio rejected CI-V command ${pending.command.map(hex).join(' ')}.`));
    } else if (pending.expect ? pending.expect.every((byte, index) => byte === payload[index])
      : payload.length === 1 && payload[0] === ACK) {
      pending.finish(null, pending.expect ? payload.slice(pending.expect.length) : []);
    }
  }

  fault(error) {
    if (this.unusable) return;
    this.unusable = true;
    this.pending?.finish(error);
    this.onFault(error);
  }

  request(command, expect = null) {
    if (this.unusable || this.closing) return Promise.reject(new Error('Reconnect before sending more CI-V commands.'));
    if (this.pending) return Promise.reject(new Error('Wait for the current CI-V command to finish.'));
    return new Promise((resolve, reject) => {
      // ACKs contain no command number. A delayed ACK after a timeout could acknowledge a different write.
      const timer = setTimeout(() => {
        this.fault(new Error(`No response to CI-V ${command.map(hex).join(' ')}. Check the address, baud and cable, then reconnect.`));
      }, 1600);
      this.pending = {
        command, expect,
        finish: (error, data) => {
          clearTimeout(timer);
          this.pending = null;
          if (error) reject(error);
          else resolve(data);
        }
      };
      this.writer.write(frame(this.address, CONTROLLER, command)).catch(error => this.fault(error));
    });
  }

  async close() {
    this.closing = true;
    this.pending?.finish(new Error('The serial port was closed.'));
    await this.reader.cancel().catch(() => {});
    await this.reading;
    this.writer.releaseLock();
    await this.port.close();
  }
}

const isBlank = bytes => bytes.length > 0 && bytes.every(byte => byte === 0xff);

export class MemoryRadio {
  constructor(link, model) {
    this.link = link;
    this.model = model;
    this.channels = channelsFor(model);
  }

  command(...bytes) { return this.link.request(bytes); }
  query(...bytes) { return this.link.request(bytes, bytes); }

  async frequency(allowBlank = false) {
    const bytes = await this.query(0x03);
    if (allowBlank && isBlank(bytes)) return null;
    if (bytes.length !== 5) throw new Error('Expected a 5-byte frequency. Set CI-V 731 mode to OFF.');
    const hz = decodeBcd(bytes);
    if (hz === 0) throw new Error('The radio returned a zero frequency.');
    return hz;
  }

  async probe() {
    await this.frequency(true);
    // Only the MkIIG documents its identification command.
    if (this.model.advanced) {
      const [id] = await this.query(0x19, 0x00);
      if (id !== 0x58) throw new Error('The CI-V device did not identify as an IC-706MKIIG.');
    }
  }

  select(channel) {
    if (channel.number == null) throw new Error('This channel is available from the front panel.');
    return this.command(0x08, ...encodeBcd(channel.number, channel.number < 100 ? 1 : 2, false));
  }

  async mode() {
    const bytes = await this.query(0x04);
    if (!MODES[bytes[0]] || bytes.length > 2) throw new Error('The radio returned an unsupported operating mode.');
    return { mode: MODES[bytes[0]], filter: [0, 1, 2].includes(bytes[1]) ? bytes[1] : null };
  }

  async optionalQuery(...bytes) {
    try {
      return await this.query(...bytes);
    } catch (error) {
      if (!(error instanceof RejectedCommand)) throw error;
      return [];
    }
  }

  async splitFrequency() {
    // MkIIG can swap the two sides of a split memory without keying the radio.
    try {
      await this.command(0x07, 0xb0);
    } catch (error) {
      if (error instanceof RejectedCommand) return null;
      throw error;
    }
    try {
      return await this.frequency();
    } finally {
      if (!this.link.unusable) await this.command(0x07, 0xb0);
    }
  }

  async toneMode() {
    const [tone] = await this.optionalQuery(0x16, 0x42);
    const [squelch] = await this.optionalQuery(0x16, 0x43);
    if (squelch === 1) return 'tsql';
    if (tone === 1 && squelch === 0) return 'tone';
    return tone === 0 && squelch === 0 ? 'off' : '';
  }

  async read(channel) {
    await this.command(0x08);
    await this.select(channel);
    const rx = await this.frequency(true);
    if (rx == null) return { rx, status: 'blank' };
    const { mode, filter } = await this.mode();
    const single = channel.type === 'edge' || mode === 'WFM';
    let tx = null;
    let offset = null;
    let toneMode = '';
    if (this.model.advanced && !single) {
      tx = await this.splitFrequency();
      if (mode === 'FM') {
        const bytes = await this.optionalQuery(0x0c);
        if (bytes.length === 3 && !isBlank(bytes)) offset = decodeBcd(bytes) * 100;
        toneMode = await this.toneMode();
      }
    }
    const duplex = single ? 'simplex' : tx != null ? 'split' : 'unknown';
    return { rx, mode, filter, duplex, offset, tx, toneMode, status: 'read' };
  }

  async stageFrequency(hz, row, fromPreset = false) {
    await this.command(0x05, ...encodeBcd(hz, 5));
    // The preset already put the VFO in FM. Avoid reselecting the mode unless a filter was requested.
    if (!fromPreset || row.filter != null) {
      await this.command(0x06, MODES.indexOf(row.mode), ...(row.filter == null ? [] : [row.filter]));
    }
  }

  async loadTonePreset(preset, split) {
    await this.command(0x08);
    await this.select(preset);
    const rx = await this.frequency(true);
    if (rx == null) throw new Error(`Tone preset ${preset.id} is blank on the radio.`);
    if ((await this.mode()).mode !== 'FM') throw new Error(`Tone preset ${preset.id} must be an FM memory.`);
    if (this.model.advanced) {
      const tone = await this.toneMode();
      if (tone && tone !== 'tone') throw new Error(`Turn on the TX tone (FM-T) in preset ${preset.id} on the radio first.`);
    }

    // Load both sides before tuning either of them, since a split source may populate both VFOs.
    for (const vfo of split ? [0x01, 0x00] : [0x00]) {
      await this.command(0x07, vfo);
      await this.command(0x0a);
      await this.checkReceive({ rx, mode: 'FM' });
    }
  }

  async stageTone(toneMode) {
    if (!['off', 'tone', 'tsql'].includes(toneMode)) return;
    if (toneMode === 'tsql') {
      await this.command(0x16, 0x42, 0);
      await this.command(0x16, 0x43, 1);
    } else {
      await this.command(0x16, 0x43, 0);
      await this.command(0x16, 0x42, Number(toneMode === 'tone'));
    }
  }

  async checkReceive(row) {
    const rx = await this.frequency();
    const { mode, filter } = await this.mode();
    if (rx !== row.rx || mode !== row.mode || (row.filter != null && row.filter !== filter)) {
      throw new Error('The radio reported a different receive frequency, mode or filter.');
    }
  }

  async checkDuplexOffset(expected, message) {
    const offset = await this.query(0x0c);
    if (offset.length !== 3 || decodeBcd(offset) * 100 !== expected) throw new Error(message);
  }

  async tonePresetDestination(channel, row) {
    if (!this.model.advanced || channel.type !== 'regular' || !Object.hasOwn(CTCSS_PRESETS, channel.number)) {
      throw new Error('Guided setup uses memories 50–99 on the IC-706MKIIG.');
    }
    validateChannel(row, channel, this.model, true);
    await this.command(0x08);
    await this.select(channel);
    return this.frequency(true);
  }

  async prepareTonePreset(channel, row, replace = false) {
    const occupiedHz = await this.tonePresetDestination(channel, row);
    if (occupiedHz != null && !replace) return { occupiedHz };

    await this.command(0x07, 0x00);
    await this.command(0x0f, 0x00);
    await this.stageFrequency(row.rx, row);
    await this.command(0x0f, 0x10);
    await this.stageTone('tone');
    await this.checkReceive(row);
    return { occupiedHz: null };
  }

  async saveTonePreset(channel, row, replace = false) {
    // Reselect the target in case the channel changed while Quick Set was open.
    // Returning to VFO A recalls its settings, including the tone set on the panel.
    if (await this.tonePresetDestination(channel, row) != null && !replace) {
      throw new Error(`Memory ${channel.id} is occupied. Prepare it again before replacing it.`);
    }
    await this.command(0x07, 0x00);
    await this.checkReceive(row);
    if (await this.toneMode() !== 'tone') throw new Error('Enable FM-T on VFO A before saving the preset.');

    try {
      await this.command(0x09);
      await this.command(0x08);
      await this.select(channel);
      await this.checkReceive(row);
      if (await this.toneMode() !== 'tone') throw new Error('The stored memory did not report FM-T.');
    } catch (error) {
      throw new Error(`Check memory ${channel.id} on the radio before retrying. ${error.message}`, { cause: error });
    }
  }

  async write(channel, row) {
    validateChannel(row, channel, this.model, true);
    const preset = resolveTonePreset(row, channel, this.channels);
    const split = row.status !== 'clear' && usesSplit(row, this.model);
    if (preset) await this.loadTonePreset(preset, split);
    await this.command(0x08);
    await this.select(channel);
    if (row.status === 'clear') {
      await this.command(0x0b);
      await this.select(channel);
      if (await this.frequency(true) !== null) throw new Error('The cleared channel still reports a frequency.');
      return { status: 'blank' };
    }

    const native = usesNativeOffset(row, this.model);
    const fmControls = this.model.advanced && row.mode === 'FM' && channel.type !== 'edge';
    await this.command(0x07, 0x00);
    await this.command(0x0f, 0x00);
    if (split) {
      await this.command(0x07, 0x01);
      await this.stageFrequency(txFrequency(row), row, Boolean(preset));
      if (fmControls) {
        await this.command(0x0f, 0x10);
        await this.stageTone(row.toneMode === 'tsql' ? 'off' : row.toneMode);
      }
      if (await this.frequency() !== txFrequency(row)) throw new Error('The radio did not accept the split TX frequency.');
    }
    await this.command(0x07, 0x00);
    await this.stageFrequency(row.rx, row, Boolean(preset));
    if (fmControls) {
      await this.command(0x0f, 0x10);
      if (native) {
        await this.command(0x0d, ...encodeBcd(row.offset / 100, 3));
        await this.command(0x0f, row.duplex === 'minus' ? 0x11 : 0x12);
      }
      await this.stageTone(row.toneMode);
    }
    if (split) await this.command(0x0f, 0x01);
    await this.checkReceive(row);
    if (native) await this.checkDuplexOffset(row.offset, 'The VFO offset magnitude differs from the plan.');

    await this.command(0x09);
    await this.command(0x08);
    await this.select(channel);
    await this.checkReceive(row);
    if (native) await this.checkDuplexOffset(row.offset, 'The stored offset magnitude differs from the plan.');
    if (split && this.model.advanced) {
      const tx = await this.splitFrequency();
      if (tx !== txFrequency(row)) throw new Error('The stored split TX frequency could not be verified.');
    }
    return { status: 'written' };
  }
}
