import { MODES, channelsFor, emptyChannel, txFrequency } from './channels.js';
import { FrameDecoder, decodeBcd, encodeBcd, frame } from './civ.js';

export class SimulatedPort {
  constructor(model, address, memories = {}) {
    this.model = model;
    this.address = address;
    this.memories = structuredClone(memories);
    this.channel = channelsFor(model)[0];
    this.channels = new Map(channelsFor(model).map(channel => [channel.number, channel]));
    this.vfos = [14_074_000, 14_076_000].map(rx => ({ ...emptyChannel(), rx, mode: 'USB', filter: 1 }));
    this.active = 0;
    this.inMemory = false;
    this.swapped = false;
    this.split = false;
    this.decoder = new FrameDecoder();
  }

  async open() {
    this.readable = new ReadableStream({ start: controller => { this.output = controller; } });
    this.writable = new WritableStream({ write: chunk => {
      this.output.enqueue(chunk.slice(0, 3));
      this.output.enqueue(chunk.slice(3));
      for (const [to, from, ...payload] of this.decoder.push(chunk)) {
        if (to !== this.address) continue;
        this.output.enqueue(frame(from, to, this.reply(payload)));
      }
    } });
  }

  async setSignals() {}
  async close() {}

  setVfoTone(toneHz) {
    this.vfos[0].toneHz = toneHz;
  }

  reply([command, ...data]) {
    const ok = [0xfb];
    const no = [0xfa];
    const memory = this.memories[this.channel.id];
    const current = this.inMemory ? memory : this.vfos[this.active];
    const advanced = this.model.advanced;
    switch (command) {
      case 0x03: {
        const hz = this.swapped && this.inMemory ? txFrequency(memory) : current?.rx;
        return [command, ...(hz == null ? [0xff] : encodeBcd(hz, 5))];
      }
      case 0x04:
        return current ? [command, MODES.indexOf(current.mode), current.filter ?? 1] : [command, 0xff];
      case 0x05:
        if (this.inMemory) return no;
        current.rx = decodeBcd(data);
        return ok;
      case 0x06:
        if (this.inMemory) return no;
        current.mode = MODES[data[0]];
        current.filter = data[1] ?? 1;
        return ok;
      case 0x07:
        if (data[0] === 0xb0 && this.inMemory) {
          if (!advanced || memory?.duplex !== 'split') return no;
          this.swapped = !this.swapped;
          return ok;
        }
        this.inMemory = false;
        if ([0, 1].includes(data[0])) this.active = data[0];
        return ok;
      case 0x08:
        this.inMemory = true;
        this.swapped = false;
        if (data.length) {
          const selected = this.channels.get(decodeBcd(data, false));
          if (!selected) return no;
          this.channel = selected;
        }
        return ok;
      case 0x09:
        if (this.inMemory) return no;
        this.memories[this.channel.id] = {
          ...current,
          duplex: this.split ? 'split' : current.duplex,
          tx: this.split ? this.vfos[1 - this.active].rx : null,
          toneHz: this.split ? this.vfos[1 - this.active].toneHz : current.toneHz
        };
        return ok;
      case 0x0a:
        if (!memory || this.inMemory) return no;
        this.vfos[this.active] = { ...memory };
        return ok;
      case 0x0b:
        if (this.channel.type !== 'regular') return no;
        delete this.memories[this.channel.id];
        return ok;
      case 0x0c:
        return advanced && current ? [command, ...encodeBcd((current.offset || 0) / 100, 3)] : no;
      case 0x0d:
        if (!advanced || !current) return no;
        current.offset = decodeBcd(data) * 100;
        return ok;
      case 0x0f:
        if (data[0] <= 1) this.split = data[0] === 1;
        else if (advanced) current.duplex = { 0x10: 'simplex', 0x11: 'minus', 0x12: 'plus' }[data[0]];
        else return no;
        return ok;
      case 0x16: {
        if (!advanced || !current || ![0x42, 0x43].includes(data[0])) return no;
        const setting = data[0] === 0x42 ? 'tone' : 'tsql';
        if (data.length === 1) return [command, data[0], Number(current.toneMode === setting)];
        if (data[1] === 1) current.toneMode = setting;
        else if (current.toneMode === setting) current.toneMode = 'off';
        return ok;
      }
      case 0x19:
        return advanced ? [command, 0x00, 0x58] : no;
      default:
        return no;
    }
  }
}

export function demoMemories(model) {
  const sample = (name, rx, mode, extra) => ({ ...emptyChannel(), name, rx, mode, status: 'draft', ...extra });
  return {
    1: sample('2M CALL', 146_520_000, 'FM', { toneMode: 'off' }),
    2: sample('LOCAL RPT', 146_940_000, 'FM', { duplex: 'minus', offset: 600_000, toneMode: 'tone', toneHz: '100.0', status: 'read' }),
    3: sample('6M CALL', 52_525_000, 'FM'),
    4: sample('20M SSB', 14_300_000, 'USB'),
    5: sample('40M CW', 7_030_000, 'CW'),
    6: sample('AIR RX', 123_450_000, 'AM'),
    ...(model.advanced ? { 7: sample('UHF RPT', 442_100_000, 'FM', { duplex: 'plus', offset: 5_000_000, toneMode: 'tone', toneHz: '123.0', status: 'read' }) } : {})
  };
}
