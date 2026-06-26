import { ScaleData } from '../types';

// Web Serial API Types
interface SerialPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface Serial {
  requestPort(options?: any): Promise<SerialPort>;
}

declare global {
  interface Navigator {
    serial: Serial;
  }
}

type ScaleCallback = (data: ScaleData) => void;

class ScaleService {
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<string> | null = null;
  private isConnected = false;
  private callbacks: ScaleCallback[] = [];
  
  // For simulation
  private simulatedWeight = 0;

  // Subscribe to weight changes
  subscribe(callback: ScaleCallback) {
    this.callbacks.push(callback);
    return () => {
      this.callbacks = this.callbacks.filter(cb => cb !== callback);
    };
  }

  private notify(data: ScaleData) {
    this.callbacks.forEach(cb => cb(data));
  }

  // Set simulated weight (for UI slider when no real scale is present)
  setSimulatedWeight(weight: number) {
    this.simulatedWeight = weight;
    this.notify({
      weight: this.simulatedWeight,
      unit: 'kg',
      isStable: true
    });
  }

  async connect() {
    if (!('serial' in navigator)) {
      console.warn("Web Serial API not supported");
      return false;
    }

    try {
      this.port = await navigator.serial.requestPort();
      await this.port.open({ baudRate: 9600 });
      this.isConnected = true;
      this.readLoop();
      return true;
    } catch (err) {
      console.error('Error connecting to scale:', err);
      return false;
    }
  }

  async disconnect() {
    if (this.reader) {
      await this.reader.cancel();
    }
    if (this.port) {
      await this.port.close();
    }
    this.isConnected = false;
    this.port = null;
  }

  private async readLoop() {
    if (!this.port?.readable) return;
    const textDecoder = new TextDecoderStream();
    const readableStreamClosed = this.port.readable.pipeTo(textDecoder.writable as any);
    this.reader = textDecoder.readable.getReader();

    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          // Parse scale data here. Most scales send something like:
          // ST,GS,+  0.545kg
          // We'll do a simple regex for numbers for this generic implementation
          this.parseScaleData(value);
        }
      }
    } catch (error) {
      console.error('Read error:', error);
    } finally {
      this.reader.releaseLock();
    }
  }

  private parseScaleData(rawData: string) {
    // Basic parser - looks for a float number in the string
    // Real implementation depends on Scale Protocol (Cas, Toledo, etc.)
    const match = rawData.match(/([\d.]+)/);
    if (match && match[1]) {
      const weight = parseFloat(match[1]);
      if (!isNaN(weight)) {
        this.notify({
          weight,
          unit: 'kg',
          isStable: true // Simplified
        });
      }
    }
  }

  getStatus() {
    return this.isConnected;
  }
}

export const scaleService = new ScaleService();