const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const logger = require('../../logger');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

class AudioService {
  /**
   * Транскрибация аудио файла
   */
  async transcribeAudio(audioBuffer, options = {}) {
    const startTime = Date.now();

    try {
      const {
        language = 'ru',
        temperature = 0
      } = options;

      // Создаем временный файл
      const tempDir = path.join(__dirname, '../../temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const tempFilePath = path.join(tempDir, `transcription-${Date.now()}.wav`);
      fs.writeFileSync(tempFilePath, audioBuffer);

      logger.structuredLog('info', 'audio', 'Starting transcription', null, {
        fileSize: audioBuffer.length,
        language,
        temperature,
        action: 'transcription_start'
      });

      // Отправляем в OpenAI
      const transcription = await openai.audio.transcriptions.create({
        file: fs.createReadStream(tempFilePath),
        model: 'whisper-1',
        language,
        temperature,
        response_format: 'json'
      });

      // Удаляем временный файл
      fs.unlinkSync(tempFilePath);

      const duration = Date.now() - startTime;

      logger.ai.request(null, 'stt', 'whisper-1', null, null);
      logger.ai.duration(null, 'stt', duration, 'whisper-1');

      logger.structuredLog('info', 'audio', 'Transcription completed', null, {
        durationMs: duration,
        textLength: transcription.text.length,
        language,
        action: 'transcription_complete'
      });

      return {
        text: transcription.text,
        language: transcription.language || language
      };

    } catch (error) {
      const duration = Date.now() - startTime;

      logger.ai.error(null, 'stt', error, 'whisper-1');
      logger.structuredLog('error', 'audio', 'Transcription failed', null, {
        durationMs: duration,
        error: error.message,
        action: 'transcription_error'
      });

      throw error;
    }
  }

  /**
   * Генерация речи через Universal TTS API
   */
  async generateSpeechUniversal(text, options = {}) {
    const API_URL = "http://176.109.109.217";
    const startTime = Date.now();

    const {
      model = 'silero_ru',
      voice = 'eugene',
      speed = 1.0,
      emotion = 'neutral'
    } = options;

    logger.structuredLog('info', 'audio', 'Trying Universal TTS API', null, {
      textLength: text.length,
      model,
      voice,
      speed,
      emotion,
      action: 'tts_universal_attempt'
    });

    // Используем node-fetch с прокси для надежности
    const fetch = require('node-fetch');
    const { HttpProxyAgent } = require('http-proxy-agent');

    // Настройка прокси (используем тот же, что для OpenAI)
    let agent = null;
    const proxyUrl = process.env.PROXY_HOST && process.env.PROXY_PORT
      ? (process.env.PROXY_USERNAME && process.env.PROXY_PASSWORD
        ? `http://${process.env.PROXY_USERNAME}:${process.env.PROXY_PASSWORD}@${process.env.PROXY_HOST}:${process.env.PROXY_PORT}`
        : `http://${process.env.PROXY_HOST}:${process.env.PROXY_PORT}`)
      : 'http://gZcAuu:sVXxpJ@45.147.180.108:8000';

    agent = new HttpProxyAgent(proxyUrl);
    logger.structuredLog('info', 'audio', 'Using proxy for Universal TTS API', null, {
      proxyUrl: proxyUrl.replace(/:[^:@]+@/, ':****@'),
      action: 'proxy_config'
    });

    // Настройка fetch с таймаутом и прокси
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const fetchOptions = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        model,
        voice,
        speed,
        emotion
      }),
      signal: controller.signal,
      agent: agent
    };

    // 1. Запрос на генерацию речи
    let ttsResponse;
    try {
      ttsResponse = await fetch(`${API_URL}/tts`, fetchOptions);
      clearTimeout(timeoutId);
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError' || fetchError.code === 'ECONNABORTED') {
        throw new Error('Universal TTS API request timeout');
      }
      throw new Error(`Failed to connect to Universal TTS API: ${fetchError.message}`);
    }

    if (!ttsResponse.ok) {
      const errorText = await ttsResponse.text();
      throw new Error(`Universal TTS API error: ${ttsResponse.status} ${errorText}`);
    }

    const ttsResult = await ttsResponse.json();

    if (!ttsResult.success) {
      throw new Error(`Universal TTS API failed: ${ttsResult.message || ttsResult.detail || 'Unknown error'}`);
    }

    // 2. Скачивание сгенерированного аудио файла
    const audioFileUrl = `${API_URL}${ttsResult.file_url}`;
    logger.structuredLog('info', 'audio', 'Downloading Universal TTS audio', null, {
      audioFileUrl,
      action: 'universal_download_start'
    });

    const audioController = new AbortController();
    const audioTimeoutId = setTimeout(() => audioController.abort(), 30000);

    let audioResponse;
    try {
      audioResponse = await fetch(audioFileUrl, {
        signal: audioController.signal,
        agent: agent
      });
      clearTimeout(audioTimeoutId);
    } catch (fetchError) {
      clearTimeout(audioTimeoutId);
      if (fetchError.name === 'AbortError' || fetchError.code === 'ECONNABORTED') {
        throw new Error('Universal TTS audio download timeout');
      }
      throw new Error(`Failed to download Universal TTS audio: ${fetchError.message}`);
    }

    if (!audioResponse.ok) {
      throw new Error(`Failed to download Universal TTS audio: ${audioResponse.status}`);
    }

    // Получаем бинарные данные
    const buffer = Buffer.from(await audioResponse.arrayBuffer());

    const duration = Date.now() - startTime;
    logger.ai.request(null, 'tts', 'universal-tts', null, null);
    logger.ai.duration(null, 'tts', duration, 'universal-tts');

    logger.structuredLog('info', 'audio', 'Universal TTS generation completed', null, {
      durationMs: duration,
      outputSize: buffer.length,
      model,
      voice,
      format: 'wav',
      action: 'universal_complete'
    });

    return {
      audioBuffer: buffer,
      contentType: 'audio/wav',
      size: buffer.length
    };
  }

  /**
   * Генерация речи через OpenAI TTS API (fallback)
   */
  async generateSpeechOpenAI(text, options = {}) {
    const startTime = Date.now();

    const {
      model = 'tts-1',
      voice = 'alloy',
      speed = 1.0
    } = options;

    logger.structuredLog('info', 'audio', 'Trying OpenAI TTS API (fallback)', null, {
      textLength: text.length,
      model,
      voice,
      speed,
      action: 'tts_openai_fallback'
    });

    // Используем OpenAI TTS API
    const mp3 = await openai.audio.speech.create({
      model: model,
      voice: voice,
      input: text,
      speed: speed,
      response_format: 'mp3'
    });

    // Получаем бинарные данные
    const buffer = Buffer.from(await mp3.arrayBuffer());

    const duration = Date.now() - startTime;
    logger.ai.request(null, 'tts', model, null, null);
    logger.ai.duration(null, 'tts', duration, model);

    logger.structuredLog('info', 'audio', 'OpenAI TTS generation completed', null, {
      durationMs: duration,
      outputSize: buffer.length,
      model,
      voice,
      format: 'mp3',
      action: 'openai_complete'
    });

    return {
      audioBuffer: buffer,
      contentType: 'audio/mpeg',
      size: buffer.length
    };
  }

  /**
   * Генерация речи из текста с fallback системой
   */
  async generateSpeech(text, options = {}) {
    const startTime = Date.now();

    try {
      // Сначала пробуем Universal TTS API
      try {
        logger.structuredLog('info', 'audio', 'Starting speech generation with fallback system', null, {
          textLength: text.length,
          primary: 'universal-tts',
          fallback: 'openai-tts',
          action: 'speech_start_with_fallback'
        });

        return await this.generateSpeechUniversal(text, options);
      } catch (universalError) {
        logger.structuredLog('warn', 'audio', 'Universal TTS failed, trying OpenAI fallback', null, {
          error: universalError.message,
          action: 'fallback_to_openai'
        });

        // Если Universal TTS упал, пробуем OpenAI
        return await this.generateSpeechOpenAI(text, {
          ...options,
          model: 'tts-1',
          voice: 'alloy'
        });
      }
    } catch (error) {
      const duration = Date.now() - startTime;

      console.error('[Audio Service] TTS Error (both APIs failed):', {
        message: error.message,
        stack: error.stack,
        name: error.name,
        code: error.code
      });

      logger.ai.error(null, 'tts', error, 'tts-fallback-system');
      logger.structuredLog('error', 'audio', 'Speech generation failed on all APIs', null, {
        durationMs: duration,
        textLength: text.length,
        error: error.message,
        errorStack: error.stack,
        errorName: error.name,
        errorCode: error.code,
        action: 'speech_all_failed'
      });

      throw error;
    }
  }
}

module.exports = new AudioService();
