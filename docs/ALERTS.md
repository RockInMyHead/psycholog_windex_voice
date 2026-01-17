# 🚨 Alerting Strategy

## 🎯 Цели алертинга

Обеспечить **быстрое обнаружение и реагирование** на проблемы, влияющие на пользовательский опыт.

## 📊 Ключевые метрики и пороги

### 🔴 Critical (Пейджинг, немедленное реагирование)

#### API Error Rate
- **Метрика**: `http_errors_total{status=~"5.."} / http_requests_total`
- **Порог**: > 1% за 5 минут
- **Длительность**: 5 минут
- **Описание**: Высокий процент 5xx ошибок указывает на проблемы с сервером
- **Реакция**: Немедленное расследование, возможный откат

#### P95 Latency (ключевые роуты)
- **Метрика**: `histogram_quantile(0.95, http_request_duration_seconds{route=~"/api/chat|/api/payments"})`
- **Порог**: > 500ms
- **Длительность**: 10 минут
- **Описание**: Замедление ключевых функций чата и платежей
- **Реакция**: Оптимизация производительности

#### Database Connection Issues
- **Метрика**: Отсутствие успешных запросов к БД
- **Порог**: 100% неудачных запросов
- **Длительность**: 2 минуты
- **Описание**: Проблемы с подключением к базе данных
- **Реакция**: Проверка состояния БД, возможное переключение

### 🟡 Warning (Мониторинг, реагирование в рабочее время)

#### AI Error Rate
- **Метрика**: `ai_errors_total / ai_requests_total`
- **Порог**: > 5% за 15 минут
- **Описание**: Проблемы с OpenAI API или обработкой
- **Реакция**: Проверка API ключей, квот, сетевых проблем

#### Memory Usage
- **Метрика**: Системная память процесса
- **Порог**: > 80%
- **Описание**: Потенциальные проблемы с памятью
- **Реакция**: Оптимизация кода, проверка утечек

#### Disk Space
- **Метрика**: Доступное место на диске БД
- **Порог**: < 10GB
- **Описание**: Риск заполнения диска
- **Реакция**: Очистка логов, архивирование данных

### 🔵 Info (Тренды, планирование)

#### User Growth
- **Метрика**: Рост количества активных пользователей
- **Описание**: Мониторинг роста для планирования ресурсов

#### API Usage Patterns
- **Метрика**: Распределение запросов по эндпоинтам
- **Описание**: Понимание использования для оптимизации

## 🛠️ Инструменты алертинга

### Prometheus + Alertmanager
```yaml
# Пример алерта для error rate
groups:
- name: windexs-psycholog
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.01
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High 5xx error rate"
      description: "Error rate is {{ $value | humanizePercentage }} for 5 minutes"

  - alert: HighLatency
    expr: histogram_quantile(0.95, rate(http_request_duration_seconds{route=~"/api/chat|/api/payments"}[10m])) > 0.5
    for: 10m
    labels:
      severity: critical
    annotations:
      summary: "High P95 latency"
      description: "P95 latency is {{ $value }}s for key routes"
```

### Grafana Dashboards
- **API Performance**: Latency, error rates, throughput
- **AI Usage**: Tokens consumed, error rates, response times
- **System Health**: CPU, memory, disk usage
- **Business Metrics**: User activity, payment success rate

## 📞 Escalation Procedures

### Level 1 (Critical)
1. **Немедленное уведомление** всех разработчиков
2. **Оценка влияния** на пользователей
3. **Решение в течение 15 минут** или откат

### Level 2 (Warning)
1. **Уведомление в рабочее время**
2. **Анализ и планирование исправления**
3. **Реализация в течение рабочего дня**

### Level 3 (Info)
1. **Еженедельный отчет**
2. **Планирование улучшений**

## 🎯 SLA Targets

- **Availability**: 99.5% uptime
- **Error Rate**: < 1% 5xx errors
- **Latency**: P95 < 500ms for key operations
- **Recovery Time**: < 15 minutes for critical issues

## 📋 Регулярные проверки

### Daily
- [ ] Проверка алертов за прошедший день
- [ ] Анализ error logs
- [ ] Проверка метрик производительности

### Weekly
- [ ] Обзор трендов
- [ ] Планирование оптимизаций
- [ ] Обновление алертов при необходимости

### Monthly
- [ ] Анализ инцидентов
- [ ] Обновление runbook
- [ ] Планирование capacity
