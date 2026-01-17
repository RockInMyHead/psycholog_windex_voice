const express = require('express');
const multer = require('multer');
const { validateBody } = require('../../middlewares/validate');
const { sendSuccess, sendError } = require('../../middlewares/response-helper');
const audioService = require('./audio.service');
const { transcriptionSchema, speechSchema } = require('./audio.validators');

// Настройка multer для загрузки файлов
const upload = multer({
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'audio/wav',
      'audio/mp3',
      'audio/mpeg',
      'audio/mp4',
      'audio/webm'
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Недопустимый тип файла. Разрешены: ${allowedMimes.join(', ')}`), false);
    }
  }
});

const router = express.Router();

/**
 * POST /api/audio/transcriptions
 * Транскрибация аудио файла
 */
router.post('/transcriptions', upload.single('file'), validateBody(transcriptionSchema), async (req, res) => {
  try {
    if (!req.file) {
      return sendError(res, new Error('Файл не загружен'), 400);
    }

    // Проверяем размер файла
    if (req.file.size > 25 * 1024 * 1024) {
      return sendError(res, new Error('Файл слишком большой (макс. 25MB)'), 400);
    }

    const options = {
      language: req.body.language,
      temperature: req.body.temperature
    };

    const result = await audioService.transcribeAudio(req.file.buffer, options);
    sendSuccess(res, result);

  } catch (error) {
    if (error.message.includes('Недопустимый тип файла')) {
      sendError(res, error, 400);
    } else {
      sendError(res, error);
    }
  }
});

/**
 * POST /api/audio/speech
 * Генерация речи из текста
 */
router.post('/speech', validateBody(speechSchema), async (req, res) => {
  try {
    const { text, model, voice, speed, emotion, format } = req.body;

    const result = await audioService.generateSpeech(text, { 
      model, 
      voice, 
      speed, 
      emotion, 
      format 
    });

    // Устанавливаем заголовки для бинарного ответа
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Length', result.size);
    res.setHeader('Cache-Control', 'private, max-age=3600'); // Кэшируем на 1 час

    // Отправляем бинарные данные
    res.send(result.audioBuffer);

  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
