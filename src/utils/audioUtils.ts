/**
 * Утилиты для работы с аудио в Voice API
 * Конвертация между различными форматами и кодирование в PCM
 */

export interface PCMConfig {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
}

/**
 * Конвертирует MediaStreamTrack в PCM ArrayBuffer
 */
export class PCMEncoder {
  private audioContext: AudioContext;
  private processor: ScriptProcessorNode | null = null;
  private stream: MediaStream | null = null;
  private silentGain: GainNode | null = null;
  private isRecording = false;
  private onDataCallback?: (data: ArrayBuffer) => void;

  private pcmFrameBuffer: Uint8Array = new Uint8Array(0);
  private readonly FRAME_BYTES = 640;

  constructor() {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  /**
   * Получить sample rate аудио контекста
   */
  getSampleRate(): number {
    return this.audioContext.sampleRate;
  }

  /**
   * Начинает запись и кодирование в PCM
   */
  async startRecording(
    stream: MediaStream,
    config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 },
    onData: (data: ArrayBuffer) => void
  ): Promise<void> {
    if (this.isRecording) {
      throw new Error('Already recording');
    }

    this.stream = stream;
    this.onDataCallback = onData;

    try {
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Создаем источник из MediaStream
      const source = this.audioContext.createMediaStreamSource(stream);

      // Создаем процессор для обработки аудио
      this.processor = this.audioContext.createScriptProcessor(4096, config.channels, config.channels);

      // Настраиваем процессор
      this.processor.onaudioprocess = (event) => {
        if (!this.isRecording) return;

        const inputBuffer = event.inputBuffer;
        const pcmData = this.convertToPCM(inputBuffer, config);

        if (pcmData) {
          this.emitFramedPCM(pcmData);
        }
      };

      // Подключаем процессор через "тихий" gain, чтобы node жил, но не звучал
      this.silentGain = this.audioContext.createGain();
      this.silentGain.gain.value = 0;

      source.connect(this.processor);
      this.processor.connect(this.silentGain);
      this.silentGain.connect(this.audioContext.destination);

      this.isRecording = true;
      console.log('[PCMEncoder] Recording started');
    } catch (error) {
      console.error('[PCMEncoder] Failed to start recording:', error);
      throw error;
    }
  }

  /**
   * Останавливает запись
   */
  stopRecording(): void {
    if (!this.isRecording) return;

    this.isRecording = false;
    this.pcmFrameBuffer = new Uint8Array(0);

    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }

    if (this.silentGain) {
      this.silentGain.disconnect();
      this.silentGain = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    console.log('[PCMEncoder] Recording stopped');
  }

  /**
   * Конвертирует AudioBuffer в PCM ArrayBuffer
   */
  private convertToPCM(
    audioBuffer: AudioBuffer,
    config: PCMConfig
  ): ArrayBuffer | null {
    const { sampleRate, channels, bitsPerSample } = config;
    const originalLength = audioBuffer.length;
    const channelData = audioBuffer.getChannelData(0); // Используем только первый канал

    // Ресемплинг к 16000 Hz, если необходимо
    let resampledData: Float32Array;
    let finalLength: number;

    if (audioBuffer.sampleRate !== 16000) {
      // Простой линейный ресемплинг к 16000 Hz
      const ratio = 16000 / audioBuffer.sampleRate;
      finalLength = Math.floor(originalLength * ratio);
      resampledData = new Float32Array(finalLength);

      for (let i = 0; i < finalLength; i++) {
        const originalIndex = i / ratio;
        const index = Math.floor(originalIndex);
        const fraction = originalIndex - index;

        if (index + 1 < originalLength) {
          // Линейная интерполяция
          resampledData[i] = channelData[index] * (1 - fraction) + channelData[index + 1] * fraction;
        } else {
          resampledData[i] = channelData[index];
        }
      }

      // console.log(`[PCMEncoder] Resampled from ${audioBuffer.sampleRate}Hz to 16000Hz: ${originalLength} → ${finalLength} samples`);
    } else {
      resampledData = channelData;
      finalLength = originalLength;
    }

    // Создаем ArrayBuffer для PCM данных
    const arrayBuffer = new ArrayBuffer(finalLength * (bitsPerSample / 8));
    const view = new DataView(arrayBuffer);

    // Конвертируем float данные в целые числа
    for (let i = 0; i < finalLength; i++) {
      const sample = Math.max(-1, Math.min(1, resampledData[i]));

      if (bitsPerSample === 16) {
        // 16-bit PCM
        view.setInt16(i * 2, sample * 0x7FFF, true);
      } else if (bitsPerSample === 32) {
        // 32-bit PCM
        view.setInt32(i * 4, sample * 0x7FFFFFFF, true);
      }
    }

    return arrayBuffer;
  }

  /**
   * Фреймит PCM данные в 20ms чанки (640 байт) и отправляет их
   */
  private emitFramedPCM(pcmChunk: ArrayBuffer): void {
    const incoming = new Uint8Array(pcmChunk);

    // объединяем старый хвост + новый чанк
    const merged = new Uint8Array(this.pcmFrameBuffer.length + incoming.length);
    merged.set(this.pcmFrameBuffer, 0);
    merged.set(incoming, this.pcmFrameBuffer.length);

    let offset = 0;

    // режем строго по 640 байт
    while (merged.length - offset >= this.FRAME_BYTES) {
      const frame = merged.slice(offset, offset + this.FRAME_BYTES);

      // отправляем ОДИН 20ms фрейм
      this.onDataCallback?.(frame.buffer);

      offset += this.FRAME_BYTES;
    }

    // сохраняем хвост (меньше 640 байт)
    this.pcmFrameBuffer = merged.slice(offset);
  }

  /**
   * Очищает ресурсы
   */
  dispose(): void {
    this.stopRecording();

    if (this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
  }
}

/**
 * Декодирует PCM данные в playable аудио
 */
export class PCMDecoder {
  private audioContext: AudioContext;

  constructor() {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  /**
   * Декодирует PCM ArrayBuffer в AudioBuffer
   */
  async decodePCM(
    pcmData: ArrayBuffer,
    config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 }
  ): Promise<AudioBuffer> {
    const { sampleRate, channels, bitsPerSample } = config;
    const bytesPerSample = bitsPerSample / 8;
    const length = pcmData.byteLength / bytesPerSample;

    // Создаем AudioBuffer
    const audioBuffer = this.audioContext.createBuffer(channels, length, sampleRate);
    const channelData = audioBuffer.getChannelData(0);

    const view = new DataView(pcmData);

    // Конвертируем целые числа обратно во float
    for (let i = 0; i < length; i++) {
      let sample = 0;

      if (bitsPerSample === 16) {
        sample = view.getInt16(i * 2, true) / 0x7FFF;
      } else if (bitsPerSample === 32) {
        sample = view.getInt32(i * 4, true) / 0x7FFFFFFF;
      }

      channelData[i] = sample;
    }

    return audioBuffer;
  }

  /**
   * Проигрывает AudioBuffer
   */
  async playAudioBuffer(audioBuffer: AudioBuffer): Promise<void> {
    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext.destination);
    source.start();
  }

  /**
   * Очищает ресурсы
   */
  dispose(): void {
    if (this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
  }
}

/**
 * Конвертирует WebM Blob в PCM ArrayBuffer
 */
export async function convertWebMToPCM(
  webmBlob: Blob,
  config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 }
): Promise<ArrayBuffer> {
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

  try {
    // Конвертируем blob в ArrayBuffer
    const arrayBuffer = await webmBlob.arrayBuffer();

    // Декодируем WebM
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    // Создаем PCM данные
    const pcmLength = audioBuffer.length;
    const pcmBuffer = new ArrayBuffer(pcmLength * (config.bitsPerSample / 8));
    const view = new DataView(pcmBuffer);

    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < pcmLength; i++) {
      const sample = Math.max(-1, Math.min(1, channelData[i]));

      if (config.bitsPerSample === 16) {
        view.setInt16(i * 2, sample * 0x7FFF, true);
      } else if (config.bitsPerSample === 32) {
        view.setInt32(i * 4, sample * 0x7FFFFFFF, true);
      }
    }

    return pcmBuffer;
  } finally {
    audioContext.close();
  }
}