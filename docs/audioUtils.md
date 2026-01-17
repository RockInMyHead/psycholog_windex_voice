# audioUtils.ts — Аудио утилиты

## Обзор

`audioUtils.ts` — набор утилит для работы с аудио в приложении. Включает кодирование/декодирование PCM, ресэмплинг, конвертацию форматов и управление аудио потоками.

## Архитектура

```typescript
// Конфигурация аудио
export interface PCMConfig {
  sampleRate: number;      // Частота дискретизации (Hz)
  channels: number;        // Количество каналов (1 = моно, 2 = стерео)
  bitsPerSample: number;   // Битность (16 или 32)
}

// PCM Encoder - запись с микрофона
export class PCMEncoder {
  private audioContext: AudioContext;
  private processor: ScriptProcessorNode | null = null;
  private stream: MediaStream | null = null;
  private silentGain: GainNode | null = null; // Убирает эхо
  private isRecording = false;
  private onDataCallback?: (data: ArrayBuffer) => void;
}

// PCM Decoder - проигрывание аудио
export class PCMDecoder {
  private audioContext: AudioContext;
}
```

## PCMEncoder — кодирование аудио потока

### Инициализация

```typescript
const encoder = new PCMEncoder();

// Получение текущей частоты дискретизации
const sampleRate = encoder.getSampleRate(); // 44100, 48000, etc.
```

### Запись аудио с микрофона

```typescript
async startRecording(
  stream: MediaStream,
  config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 },
  onData: (data: ArrayBuffer) => void
): Promise<void>
```

**Параметры:**
- `stream` — MediaStream от `getUserMedia()`
- `config` — конфигурация PCM
- `onData` — callback с закодированными данными

**Пример использования:**

```typescript
// Получение доступа к микрофону
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    sampleRate: 16000,
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true
  }
});

// Запуск записи
const encoder = new PCMEncoder();
await encoder.startRecording(
  stream,
  { sampleRate: 16000, channels: 1, bitsPerSample: 16 },
  (pcmData) => {
    // Отправка данных в Voice API
    voiceAPI.sendAudio(pcmData);
  }
);
```

### Внутренняя архитектура записи

```typescript
async startRecording(...) {
  // Возобновление AudioContext если suspended
  if (this.audioContext.state === 'suspended') {
    await this.audioContext.resume();
  }

  // Создание источника из MediaStream
  const source = this.audioContext.createMediaStreamSource(stream);

  // Создание ScriptProcessor для обработки аудио
  this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

  // *** КЛЮЧЕВОЕ: Убираем эхо через silent gain ***
  this.silentGain = this.audioContext.createGain();
  this.silentGain.gain.value = 0; // Полная тишина

  // Обработка аудио данных
  this.processor.onaudioprocess = (event) => {
    if (!this.isRecording) return;

    const inputBuffer = event.inputBuffer;
    const pcmData = this.convertToPCM(inputBuffer, config);

    if (pcmData && this.onDataCallback) {
      this.onDataCallback(pcmData);
    }
  };

  // *** КЛЮЧЕВОЕ: Подключение через silent gain ***
  source.connect(this.processor);
  this.processor.connect(this.silentGain);
  this.silentGain.connect(this.audioContext.destination);

  this.isRecording = true;
}
```

### Ресэмплинг аудио

```typescript
private convertToPCM(audioBuffer: AudioBuffer, config: PCMConfig): ArrayBuffer | null {
  const { sampleRate: targetSampleRate, channels, bitsPerSample } = config;
  const originalSampleRate = audioBuffer.sampleRate;
  const channelData = audioBuffer.getChannelData(0);

  // Ресэмплинг к 16kHz если необходимо
  if (originalSampleRate !== targetSampleRate) {
    const ratio = targetSampleRate / originalSampleRate;
    const originalLength = channelData.length;
    const finalLength = Math.floor(originalLength * ratio);
    const resampledData = new Float32Array(finalLength);

    // Линейная интерполяция
    for (let i = 0; i < finalLength; i++) {
      const originalIndex = i / ratio;
      const index = Math.floor(originalIndex);
      const fraction = originalIndex - index;

      if (index + 1 < originalLength) {
        resampledData[i] = channelData[index] * (1 - fraction) +
                         channelData[index + 1] * fraction;
      } else {
        resampledData[i] = channelData[index];
      }
    }

    console.log(`Resampled from ${originalSampleRate}Hz to ${targetSampleRate}Hz`);
  }

  // Конвертация в PCM
  const arrayBuffer = new ArrayBuffer(finalLength * (bitsPerSample / 8));
  const view = new DataView(arrayBuffer);

  for (let i = 0; i < finalLength; i++) {
    const sample = Math.max(-1, Math.min(1, resampledData[i]));

    if (bitsPerSample === 16) {
      view.setInt16(i * 2, sample * 0x7FFF, true);
    } else if (bitsPerSample === 32) {
      view.setInt32(i * 4, sample * 0x7FFFFFFF, true);
    }
  }

  return arrayBuffer;
}
```

### Остановка записи

```typescript
stopRecording(): void {
  if (!this.isRecording) return;

  this.isRecording = false;

  // Отключение всех узлов
  if (this.processor) {
    this.processor.disconnect();
    this.processor = null;
  }

  if (this.silentGain) {
    this.silentGain.disconnect();
    this.silentGain = null;
  }

  // Остановка MediaStream треков
  if (this.stream) {
    this.stream.getTracks().forEach(track => track.stop());
    this.stream = null;
  }

  console.log('PCMEncoder: Recording stopped');
}
```

### Очистка ресурсов

```typescript
dispose(): void {
  this.stopRecording();

  // Закрытие AudioContext
  if (this.audioContext.state !== 'closed') {
    this.audioContext.close();
  }
}
```

## PCMDecoder — декодирование аудио

### Декодирование PCM в AudioBuffer

```typescript
async decodePCM(
  pcmData: ArrayBuffer,
  config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 }
): Promise<AudioBuffer>
```

**Пример:**

```typescript
const decoder = new PCMDecoder();

const audioBuffer = await decoder.decodePCM(
  pcmData,
  { sampleRate: 16000, channels: 1, bitsPerSample: 16 }
);

// Проигрывание
await decoder.playAudioBuffer(audioBuffer);
```

### Проигрывание AudioBuffer

```typescript
async playAudioBuffer(audioBuffer: AudioBuffer): Promise<void> {
  const source = this.audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(this.audioContext.destination);
  source.start();
}
```

## Конвертация форматов

### WebM в PCM

```typescript
export async function convertWebMToPCM(
  webmBlob: Blob,
  config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 }
): Promise<ArrayBuffer>
```

**Используется для legacy режима с MediaRecorder:**

```typescript
// Запись через MediaRecorder (legacy)
const mediaRecorder = new MediaRecorder(stream, {
  mimeType: 'audio/webm'
});

mediaRecorder.ondataavailable = (event) => {
  if (event.data.size > 0) {
    chunks.push(event.data);
  }
};

mediaRecorder.onstop = async () => {
  const webmBlob = new Blob(chunks, { type: 'audio/webm' });

  // Конвертация в PCM для отправки
  const pcmData = await convertWebMToPCM(webmBlob);
  voiceAPI.sendAudio(pcmData);
};
```

## Ключевые особенности

### 1. **Устранение эха (Silent Gain)**
```typescript
// ScriptProcessor по умолчанию подключается к destination,
// что вызывает эхо. Используем gain с gain.value = 0
this.silentGain = this.audioContext.createGain();
this.silentGain.gain.value = 0; // Тихий узел

source.connect(this.processor);
this.processor.connect(this.silentGain);
this.silentGain.connect(this.audioContext.destination);
```

### 2. **Адаптивный ресэмплинг**
```typescript
// Автоматическое приведение к 16kHz для Voice API
if (audioBuffer.sampleRate !== 16000) {
  // Линейная интерполяция для качественного ресэмплинга
  const ratio = 16000 / audioBuffer.sampleRate;
  const finalLength = Math.floor(originalLength * ratio);
  // ... интерполяция
}
```

### 3. **Поддержка битностей**
- **16-bit PCM**: `view.setInt16(i * 2, sample * 0x7FFF, true)`
- **32-bit PCM**: `view.setInt32(i * 4, sample * 0x7FFFFFFF, true)`

### 4. **Graceful error handling**
```typescript
// Все методы асинхронны и возвращают Promise
// Полная очистка ресурсов в dispose()
// Проверка состояния AudioContext
```

### 5. **Совместимость**
- **Web Audio API**: для всех браузеров
- **MediaStream API**: для доступа к микрофону
- **ScriptProcessorNode**: для обработки в реальном времени

## Использование в приложении

### Voice API режим (рекомендуемый)

```typescript
// 1. Получение микрофона
const stream = await navigator.mediaDevices.getUserMedia({
  audio: { sampleRate: 16000, channelCount: 1 }
});

// 2. PCM кодирование с ресэмплингом
const encoder = new PCMEncoder();
await encoder.startRecording(stream, config, (pcmData) => {
  voiceAPI.sendAudio(pcmData); // Прямая отправка
});

// 3. Остановка
encoder.stopRecording();
encoder.dispose();
```

### Legacy режим (MediaRecorder)

```typescript
// 1. Запись в WebM
const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
recorder.start();

// 2. Конвертация в PCM при остановке
recorder.onstop = async () => {
  const webmBlob = new Blob(chunks);
  const pcmData = await convertWebMToPCM(webmBlob);
  // Отправка куда-то...
};
```

## Производительность

### Оптимизации

1. **Буфер 4096 сэмплов** — баланс между latency и CPU
2. **Mono аудио** — экономия bandwidth
3. **16-bit PCM** — оптимальный размер для Voice API
4. **Очереди в WavPlayer** — предотвращение наложения

### Потребление ресурсов

- **CPU**: ~5-10% при записи 16kHz mono
- **Memory**: ~1-2MB на активную сессию
- **Network**: ~32kbps при постоянной передаче

## Отладка

### Диагностика уровня громкости

```typescript
// В sendAudio callback (закомментировано для чистоты)
const i16 = new Int16Array(audioData);
let sum = 0;
for (let i = 0; i < Math.min(i16.length, 1000); i++) {
  sum += Math.abs(i16[i]);
}
const avgAbs = sum / Math.min(i16.length, 1000);
console.log('PCM avgAbs:', avgAbs.toFixed(2), 'bytes:', audioData.byteLength);
```

### Мониторинг ресэмплинга

```typescript
console.log(`Resampled from ${originalSampleRate}Hz to ${targetSampleRate}Hz: ${originalLength} → ${finalLength} samples`);
```

Эти утилиты обеспечивают надежную обработку аудио в реальном времени, совместимую с Voice API и legacy системами.