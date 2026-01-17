const Joi = require('joi');

// STT - транскрибация аудио
const transcriptionSchema = Joi.object({
  language: Joi.string()
    .length(2)
    .default('ru')
    .optional()
    .messages({
      'string.length': 'language должен быть 2-х символьным кодом'
    }),
  temperature: Joi.number()
    .min(0)
    .max(1)
    .default(0)
    .optional()
});

// TTS - генерация речи (поддерживает Universal TTS и OpenAI TTS)
const speechSchema = Joi.object({
  text: Joi.string()
    .min(1)
    .max(5000) // Universal TTS API limit (OpenAI поддерживает до 4096)
    .required()
    .messages({
      'string.min': 'text не может быть пустым',
      'string.max': 'text не может превышать 5000 символов'
    }),
  // Universal TTS модели
  model: Joi.string()
    .valid('silero_ru', 'silero_en', 'silero_es', 'silero_fr', 'silero_de', 'tts-1', 'tts-1-hd')
    .default('silero_ru')
    .optional(),
  // Universal TTS и OpenAI голоса
  voice: Joi.string()
    .default('eugene')
    .optional(),
  speed: Joi.number()
    .min(0.1) // Universal TTS min
    .max(4.0) // OpenAI TTS max (Universal поддерживает до 3.0)
    .default(1.0)
    .optional(),
  // Только для Universal TTS
  emotion: Joi.string()
    .valid('neutral', 'happy', 'sad', 'angry')
    .default('neutral')
    .optional(),
  pause_between_sentences: Joi.number()
    .min(0.0)
    .max(2.0)
    .default(0.0)
    .optional(),
  format: Joi.string()
    .valid('wav', 'mp3')
    .default('wav')
    .optional()
});

module.exports = {
  transcriptionSchema,
  speechSchema
};
