#!/bin/bash

# Быстрая установка SSL сертификата для psycholog.windexs.ru
# Использование: ./SSL_QUICK_SETUP.sh

echo "🔐 Установка SSL сертификата для psycholog.windexs.ru"
echo ""

# Проверка, что скрипт запущен на сервере
if [ ! -f "/etc/nginx/sites-available/psycholog.windexs.ru" ]; then
    echo "❌ Ошибка: Скрипт должен быть запущен на сервере 87.242.102.90"
    exit 1
fi

# Шаг 1: Установка certbot
echo "📦 Шаг 1: Установка Certbot..."
sudo apt update
sudo apt install certbot python3-certbot-nginx -y

# Шаг 2: Проверка DNS
echo ""
echo "🌐 Шаг 2: Проверка DNS..."
DNS_IP=$(dig +short psycholog.windexs.ru | tail -1)
if [ "$DNS_IP" != "87.242.102.90" ]; then
    echo "⚠️  Внимание: DNS может указывать на другой IP ($DNS_IP)"
    echo "   Убедитесь, что домен указывает на 87.242.102.90"
    read -p "Продолжить? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Шаг 3: Проверка портов
echo ""
echo "🔌 Шаг 3: Проверка открытых портов..."
if ! sudo ufw status | grep -q "80/tcp.*ALLOW"; then
    echo "   Открытие порта 80..."
    sudo ufw allow 80/tcp
fi
if ! sudo ufw status | grep -q "443/tcp.*ALLOW"; then
    echo "   Открытие порта 443..."
    sudo ufw allow 443/tcp
fi

# Шаг 4: Получение сертификата
echo ""
echo "📜 Шаг 4: Получение SSL сертификата..."
echo "   Это может занять несколько минут..."
sudo certbot --nginx -d psycholog.windexs.ru -d www.psycholog.windexs.ru --non-interactive --agree-tos --email admin@windexs.ru

# Шаг 5: Проверка
echo ""
echo "✅ Шаг 5: Проверка установки..."
if [ -f "/etc/letsencrypt/live/psycholog.windexs.ru/fullchain.pem" ]; then
    echo "   ✓ Сертификат установлен успешно!"
    echo ""
    echo "   Информация о сертификате:"
    sudo openssl x509 -in /etc/letsencrypt/live/psycholog.windexs.ru/cert.pem -noout -subject -dates
    echo ""
    echo "   Проверка конфигурации nginx..."
    sudo nginx -t
    echo ""
    echo "   Перезагрузка nginx..."
    sudo systemctl reload nginx
    echo ""
    echo "🎉 Готово! SSL сертификат установлен и настроен."
    echo ""
    echo "📋 Следующие шаги:"
    echo "   1. Проверьте сайт: https://psycholog.windexs.ru"
    echo "   2. Проверьте SSL: https://www.ssllabs.com/ssltest/analyze.html?d=psycholog.windexs.ru"
    echo "   3. Автоматическое обновление настроено автоматически"
else
    echo "   ❌ Ошибка: Сертификат не был установлен"
    echo "   Проверьте логи: sudo certbot certificates"
    exit 1
fi

