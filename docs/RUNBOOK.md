# 📋 Runbook: Windexs-Психолог

## 🚨 Инциденты и их разрешение

### 🔴 Critical: 5xx Error Rate > 1%

#### Симптомы
- `http_errors_total{status=~"5.."}` > 1% за 5 минут
- Пользователи жалуются на ошибки
- Графики показывают рост 5xx ошибок

#### Немедленные действия (первые 5 минут)
1. **Проверить метрики**
   ```bash
   curl http://localhost:9090/api/v1/query?query=http_errors_total{status=~"5.."}[5m]
   ```

2. **Посмотреть логи ошибок**
   ```bash
   tail -f logs/error-`date +%Y-%m-%d`.log | jq '.message, .requestId'
   ```

3. **Проверить статус сервисов**
   ```bash
   curl http://localhost:1033/health
   curl http://localhost:1033/ready
   ```

#### Диагностика
1. **База данных**
   ```bash
   # Проверить соединения
   sqlite3 data/app.db ".stats on" ".dbinfo"

   # Проверить WAL режим
   sqlite3 data/app.db "PRAGMA journal_mode; PRAGMA wal_checkpoint;"
   ```

2. **OpenAI API**
   ```bash
   # Проверить логи AI ошибок
   grep "ai.*error" logs/app-`date +%Y-%m-%d`.log | tail -10
   ```

3. **Системные ресурсы**
   ```bash
   # CPU/Memory
   top -p $(pgrep node)

   # Disk space
   df -h
   ```

#### Решения
1. **Перезапуск сервиса** (если не помогает БД)
   ```bash
   pm2 restart zen-mind-mate
   ```

2. **Очистка WAL** (если SQLite заблокирован)
   ```bash
   sqlite3 data/app.db "PRAGMA wal_checkpoint(TRUNCATE);"
   ```

3. **Откат кода** (если ошибка в коде)
   ```bash
   git log --oneline -10
   git revert <commit-hash>
   ```

#### Восстановление
1. Мониторить метрики 15 минут после исправления
2. Уведомить пользователей через status page
3. Проанализировать причину постфактум

---

### 🟡 Warning: High Latency P95 > 500ms

#### Симптомы
- `histogram_quantile(0.95, http_request_duration_seconds{route=~"/api/chat|/api/payments"})` > 0.5
- Пользователи жалуются на медленную работу
- AI ответы приходят с задержкой

#### Диагностика
1. **Профилирование запросов**
   ```bash
   # Посмотреть slowest requests
   grep "durationMs.*[0-9]\{4,\}" logs/app-*.log | sort -k2 -n | tail -10
   ```

2. **AI метрики**
   ```bash
   curl http://localhost:9090/api/v1/query?query=ai_request_duration_seconds
   ```

3. **БД производительность**
   ```bash
   # Explain query
   sqlite3 data/app.db "EXPLAIN QUERY PLAN SELECT * FROM chat_messages WHERE session_id = ?;"
   ```

#### Оптимизации
1. **Индексы БД**
   ```sql
   CREATE INDEX IF NOT EXISTS idx_chat_messages_timestamp ON chat_messages(timestamp);
   CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON chat_sessions(user_id);
   ```

2. **Кэширование**
   - Добавить Redis для частых запросов
   - Кэшировать профили пользователей

3. **AI оптимизации**
   - Уменьшить `max_tokens` для чата
   - Добавить rate limiting

---

### 🔵 Info: Payment Processing Issues

#### Симптомы
- Webhook'и не обрабатываются
- Деньги не зачисляются
- Пользователи жалуются на платежи

#### Проверка
1. **Webhook логи**
   ```bash
   grep "webhook" logs/app-*.log | tail -20
   ```

2. **Статус платежей**
   ```sql
   SELECT status, COUNT(*) FROM payments GROUP BY status;
   ```

3. **YooKassa статус**
   ```bash
   # Проверить webhook endpoint
   curl -X POST http://localhost:1033/api/payments/webhook \
     -H "Content-Type: application/json" \
     -d '{"test": "webhook"}'
   ```

#### Исправление
1. **Проверить idempotency**
   ```sql
   SELECT idempotency_key, COUNT(*) FROM wallet_transactions
   GROUP BY idempotency_key HAVING COUNT(*) > 1;
   ```

2. **Переобработать webhook**
   ```bash
   # Вручную вызвать webhook для проблемного платежа
   # Используя данные из логов
   ```

---

## 🛠️ Регулярное обслуживание

### Daily Checks
```bash
# Health check
curl http://localhost:1033/health
curl http://localhost:1033/ready

# Disk space
df -h | grep -E "(Filesystem|/)$"

# Database size
ls -lh data/app.db*

# Log sizes
du -sh logs/
```

### Weekly Tasks
1. **Ротация логов**
   ```bash
   find logs/ -name "*.log" -mtime +7 -delete
   ```

2. **Оптимизация БД**
   ```sql
   VACUUM;
   ANALYZE;
   ```

---

## 🚨 Disaster Recovery Plan

### Emergency Contacts
- **Primary On-Call**: [Your Name] - [Phone] - [Email]
- **Secondary On-Call**: [Backup Contact]
- **Infrastructure Team**: For server/network issues

### Severity Levels
- **🔴 CRITICAL**: Service down, data loss risk
- **🟠 HIGH**: Service degraded, user impact
- **🟡 MEDIUM**: Performance issues, monitoring alerts
- **🟢 LOW**: Non-critical issues

### Database Disaster Scenarios

#### Scenario 1: Database Corruption (CRITICAL)
**Symptoms**: `PRAGMA integrity_check;` fails, application errors

**Immediate Actions** (Within 5 minutes):
```bash
# 1. Stop the application immediately
sudo systemctl stop windexs-psycholog

# 2. Create emergency backup of corrupted files
cp data/app.db data/app.db.corrupted.$(date +%s)
cp data/app.db-wal data/app.db-wal.corrupted.$(date +%s) 2>/dev/null || true
cp data/app.db-shm data/app.db-shm.corrupted.$(date +%s) 2>/dev/null || true

# 3. Check corruption extent
sqlite3 data/app.db.corrupted "PRAGMA integrity_check;"

# 4. Attempt quick repair
sqlite3 data/app.db.corrupted "REINDEX;" 2>/dev/null || echo "Reindex failed"
sqlite3 data/app.db.corrupted "VACUUM;" 2>/dev/null || echo "Vacuum failed"
```

**Recovery Steps**:
```bash
# 1. Find latest good backup
ls -la secure-backups/app-*.db.gz.enc | tail -1

# 2. Decrypt and extract backup
BACKUP_FILE=$(ls -t secure-backups/app-*.db.gz.enc | head -1)
openssl enc -d -aes-256-cbc -pbkdf2 -in "$BACKUP_FILE" -out restored.db.gz -k "$BACKUP_ENCRYPTION_KEY"
gunzip restored.db.gz

# 3. Verify restored database
sqlite3 restored.db "PRAGMA integrity_check;"
sqlite3 restored.db "PRAGMA foreign_key_check;"
sqlite3 restored.db "SELECT COUNT(*) FROM users;"

# 4. Replace corrupted database
mv data/app.db data/app.db.corrupted.backup
mv restored.db data/app.db

# 5. Start application
sudo systemctl start windexs-psycholog

# 6. Run smoke tests
curl -f http://localhost:1033/health
curl -f http://localhost:1033/ready
```

**RTO**: 30 minutes | **RPO**: 1 hour (backup frequency)

#### Scenario 2: Disk Full (HIGH)
**Symptoms**: Application crashes, "disk full" errors

**Immediate Actions**:
```bash
# 1. Check disk usage
df -h

# 2. Emergency cleanup
find logs/ -name "*.log" -mtime +7 -delete
find backups/ -name "app-*.db.gz" -mtime +7 -delete

# 3. If still full, stop non-essential services
# 4. Add disk space or migrate to larger volume
```

#### Scenario 3: WAL File Explosion (MEDIUM)
**Symptoms**: WAL file > 1GB, slow queries

**Recovery**:
```bash
# 1. Run maintenance script
./scripts/maintain_sqlite.sh

# 2. Force WAL checkpoint
sqlite3 "$SQLITE_PATH" "PRAGMA wal_checkpoint(TRUNCATE);"
```

#### Scenario 4: Complete Server Loss (CRITICAL)
**Recovery from Cloud Backup**:
```bash
# 1. Provision new server
# 2. Download backup from S3
aws s3 cp s3://your-backup-bucket/backups/ ./secure-backups/ --recursive

# 3. Restore database
./scripts/secure_backup.sh --restore [latest-backup]

# 4. Start application
sudo systemctl start windexs-psycholog
```

### Testing Recovery Procedures

#### Weekly Restore Drill
```bash
# Automated drill
./scripts/restore_drill.sh

# Manual verification
curl -X POST http://localhost:1033/api/chat/sessions \
  -H "Content-Type: application/json" \
  -d '{"userId": "test-user", "title": "Recovery Test"}'
```

### Prevention Measures

#### Monitoring Setup
```bash
# Add to crontab:
# */5 * * * * /opt/zen-mind-mate/scripts/monitor_sqlite.sh
# 0 * * * * /opt/zen-mind-mate/scripts/backup_sqlite.sh
# 0 2 * * * /opt/zen-mind-mate/scripts/maintain_sqlite.sh
# 0 3 * * 1 /opt/zen-mind-mate/scripts/restore_drill.sh
```

#### Alert Thresholds
- **Disk > 85%**: Page on-call engineer
- **Backup failed**: Alert within 2 hours
- **Integrity check failed**: Immediate page
- **Service down**: Alert after 2 failed health checks

3. **Проверка индексов**
   ```sql
   SELECT name, sql FROM sqlite_master WHERE type='index';
   ```

### Monthly Tasks
1. **Анализ метрик**
   - Тренды использования AI
   - Рост базы пользователей
   - Пиковые нагрузки

2. **Обновление зависимостей**
   ```bash
   npm audit
   npm update
   ```

---

## 📊 Мониторинг и метрики

### Key Metrics to Monitor
- `http_requests_total` - общее количество запросов
- `http_request_duration_seconds` - время ответа
- `ai_requests_total` - использование AI
- `payments_total` - платежи
- `db_query_duration_seconds` - запросы к БД

### Dashboards
- **API Performance**: Latency, errors, throughput
- **AI Usage**: Tokens, costs, success rates
- **Business**: Users, payments, engagement
- **System**: CPU, memory, disk, network

---

## 🚀 Deploy и Rollback

## 🚨 Critical Production Rules

### Single Writer Rule (SQLite Constraint)
**SQLite supports only ONE writer process at a time.** Multiple instances writing to the same database file will cause corruption.

**Production Deployment:**
- ✅ **One backend instance only** - Single API server handles all writes
- ✅ **Read replicas** - Multiple instances for reads (if needed in future)
- ✅ **Load balancer** - Routes requests to single writer instance

**Scaling Strategy (Future):**
- Queue writes through Redis/Message Queue
- Single writer processes queue
- Multiple readers for queries

**Deployment Checklist:**
- [ ] Only 1 PM2 instance configured
- [ ] Docker container runs as single process
- [ ] Kubernetes deployment has `replicas: 1`
- [ ] Load balancer points to single instance

### Deploy Process
```bash
# 1. Backup database (VACUUM INTO for consistency)
sqlite3 $SQLITE_PATH "VACUUM INTO 'backups/pre-deploy-$(date +%Y%m%d_%H%M%S).db';"

# 2. Pull latest code
git pull origin main

# 3. Install dependencies
npm ci

# 4. Run migrations (with backup)
npm run db:migrate

# 5. Build and restart (single instance)
npm run build
pm2 restart windexs-psycholog --instances 1

# 6. Health check
curl http://localhost:1033/health
curl http://localhost:1033/ready
```

### Rollback Process
```bash
# 1. Restore database
cp data/app.db.backup.latest data/app.db

# 2. Rollback code
git reset --hard HEAD~1

# 3. Reinstall and restart
npm ci
npm run build
pm2 restart zen-mind-mate
```

---

## 📞 Контакты и Escalation

### On-call Schedule
- **Primary**: @developer1
- **Secondary**: @developer2
- **Manager**: @techlead

### Emergency Contacts
- **Infrastructure**: infrastructure@company.com
- **Security**: security@company.com
- **Legal**: legal@company.com

### External Services
- **YooKassa Support**: support@yookassa.ru
- **OpenAI Support**: help.openai.com
- **Hosting Provider**: support@hosting.com

---

## 📝 Incident Response Template

### 1. Detection
- Когда и как обнаружена проблема
- Какие метрики/алерты сработали

### 2. Impact Assessment
- Сколько пользователей затронуто
- Какой функционал не работает

### 3. Timeline
- Время обнаружения
- Время начала работ
- Время восстановления

### 4. Root Cause
- Что вызвало проблему
- Технический анализ

### 5. Resolution
- Какие действия предприняты
- Как проблема решена

### 6. Prevention
- Что сделать, чтобы избежать в будущем
- Необходимые улучшения

---

## 🎯 SLA Compliance

- **Uptime**: 99.5%
- **Error Rate**: < 1%
- **Latency**: P95 < 500ms
- **Recovery Time**: < 15 min for critical issues

*Последнее обновление: $(date)*
