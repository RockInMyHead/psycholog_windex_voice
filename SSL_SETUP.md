# Установка SSL сертификата для psycholog.windexs.ru

## Метод 1: Let's Encrypt (Certbot) - Рекомендуемый способ

### Шаг 1: Установка Certbot

```bash
# На сервере 87.242.102.90
sudo apt update
sudo apt install certbot python3-certbot-nginx -y
```

### Шаг 2: Убедитесь, что домен указывает на сервер

Проверьте, что DNS запись для `psycholog.windexs.ru` указывает на IP `87.242.102.90`:

```bash
# Проверка DNS
dig psycholog.windexs.ru +short
# Должен вернуть: 87.242.102.90
```

### Шаг 3: Убедитесь, что порты 80 и 443 открыты

```bash
# Проверка открытых портов
sudo ufw status
# Должны быть открыты порты 80 и 443

# Если нет, откройте их:
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

### Шаг 4: Получение SSL сертификата

#### Вариант A: Автоматическая установка (nginx уже настроен)

```bash
# Certbot автоматически настроит nginx
sudo certbot --nginx -d psycholog.windexs.ru -d www.psycholog.windexs.ru
```

#### Вариант B: Только получение сертификата (ручная настройка nginx)

```bash
# Получить сертификат без автоматической настройки nginx
sudo certbot certonly --nginx -d psycholog.windexs.ru -d www.psycholog.windexs.ru
```

### Шаг 5: Проверка установки

```bash
# Проверка сертификатов
sudo certbot certificates

# Проверка срока действия
sudo openssl x509 -in /etc/letsencrypt/live/psycholog.windexs.ru/cert.pem -noout -dates

# Проверка конфигурации nginx
sudo nginx -t

# Перезагрузка nginx
sudo systemctl reload nginx
```

### Шаг 6: Автоматическое обновление

Let's Encrypt сертификаты действительны 90 дней. Certbot автоматически обновляет их, но можно проверить:

```bash
# Тестовое обновление
sudo certbot renew --dry-run

# Ручное обновление (если нужно)
sudo certbot renew

# После обновления перезагрузите nginx
sudo systemctl reload nginx
```

## Метод 2: Ручная установка существующего сертификата

Если у вас уже есть SSL сертификат (от другого провайдера):

### Шаг 1: Скопируйте файлы сертификата на сервер

```bash
# На локальной машине
scp fullchain.pem user1@87.242.102.90:/tmp/
scp privkey.pem user1@87.242.102.90:/tmp/
```

### Шаг 2: Установите сертификат на сервере

```bash
# На сервере
sudo mkdir -p /etc/ssl/certs/psycholog.windexs.ru
sudo mkdir -p /etc/ssl/private/psycholog.windexs.ru

# Скопируйте файлы
sudo cp /tmp/fullchain.pem /etc/ssl/certs/psycholog.windexs.ru/
sudo cp /tmp/privkey.pem /etc/ssl/private/psycholog.windexs.ru/

# Установите правильные права доступа
sudo chmod 644 /etc/ssl/certs/psycholog.windexs.ru/fullchain.pem
sudo chmod 600 /etc/ssl/private/psycholog.windexs.ru/privkey.pem
sudo chown root:root /etc/ssl/certs/psycholog.windexs.ru/fullchain.pem
sudo chown root:root /etc/ssl/private/psycholog.windexs.ru/privkey.pem
```

### Шаг 3: Обновите конфигурацию nginx

Отредактируйте `/etc/nginx/sites-available/psycholog.windexs.ru`:

```nginx
ssl_certificate /etc/ssl/certs/psycholog.windexs.ru/fullchain.pem;
ssl_certificate_key /etc/ssl/private/psycholog.windexs.ru/privkey.pem;
```

### Шаг 4: Примените изменения

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## Проверка SSL сертификата

### Онлайн проверка:
- https://www.ssllabs.com/ssltest/analyze.html?d=psycholog.windexs.ru
- https://www.sslshopper.com/ssl-checker.html#hostname=psycholog.windexs.ru

### Командная строка:

```bash
# Проверка срока действия
openssl s_client -connect psycholog.windexs.ru:443 -servername psycholog.windexs.ru < /dev/null 2>/dev/null | openssl x509 -noout -dates

# Проверка цепочки сертификатов
openssl s_client -connect psycholog.windexs.ru:443 -servername psycholog.windexs.ru < /dev/null 2>/dev/null | openssl x509 -noout -text | grep -A 5 "Issuer"

# Проверка через curl
curl -vI https://psycholog.windexs.ru 2>&1 | grep -i "SSL\|certificate"
```

## Решение проблем

### Проблема: "Failed to obtain certificate"

**Решение:**
1. Убедитесь, что домен указывает на правильный IP
2. Убедитесь, что порты 80 и 443 открыты
3. Временно отключите файрвол для тестирования:
   ```bash
   sudo ufw disable
   # Попробуйте снова получить сертификат
   sudo ufw enable
   ```

### Проблема: "Certificate has expired"

**Решение:**
```bash
# Обновите сертификат
sudo certbot renew

# Перезагрузите nginx
sudo systemctl reload nginx
```

### Проблема: "nginx: [emerg] SSL_CTX_use_certificate"

**Решение:**
1. Проверьте пути к файлам сертификатов
2. Проверьте права доступа к файлам
3. Убедитесь, что файлы существуют:
   ```bash
   sudo ls -la /etc/letsencrypt/live/psycholog.windexs.ru/
   ```

## Автоматическое обновление через cron

Certbot обычно устанавливает автоматическое обновление, но можно проверить:

```bash
# Проверка cron задач
sudo systemctl list-timers | grep certbot

# Или проверьте crontab
sudo crontab -l | grep certbot
```

Если автоматическое обновление не настроено, добавьте в crontab:

```bash
sudo crontab -e
# Добавьте строку:
0 0,12 * * * certbot renew --quiet && systemctl reload nginx
```

## Текущая конфигурация nginx

Ваша текущая конфигурация в `nginx.conf` уже настроена для использования Let's Encrypt:

```nginx
ssl_certificate /etc/letsencrypt/live/psycholog.windexs.ru/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/psycholog.windexs.ru/privkey.pem;
```

Просто выполните команду из Шага 4, и certbot автоматически настроит всё необходимое!

