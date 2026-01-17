#!/usr/bin/env node

const http = require('http');

/**
 * Smoke test для проверки наблюдаемости
 * Проверяет: health, ready, metrics, логирование
 */

const BASE_URL = 'http://localhost:1033';
const serverProcess = null; // В реальности нужно запустить сервер

async function makeRequest(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-Id': 'test-request-123'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, headers: res.headers, body: json });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

async function testHealth() {
  console.log('🩺 Testing /health endpoint...');
  try {
    const response = await makeRequest('/health');
    if (response.status === 200 && response.body.status === 'OK') {
      console.log('✅ Health check passed');
      return true;
    } else {
      console.log('❌ Health check failed:', response);
      return false;
    }
  } catch (error) {
    console.log('❌ Health check error:', error.message);
    return false;
  }
}

async function testReady() {
  console.log('🎯 Testing /ready endpoint...');
  try {
    const response = await makeRequest('/ready');
    if (response.status === 200 && response.body.status === 'ready') {
      console.log('✅ Readiness check passed');
      return true;
    } else {
      console.log('❌ Readiness check failed:', response);
      return false;
    }
  } catch (error) {
    console.log('❌ Readiness check error:', error.message);
    return false;
  }
}

async function testMetrics() {
  console.log('📊 Testing /metrics endpoint...');
  try {
    const response = await makeRequest('/metrics');
    if (response.status === 200 && response.body.includes('# HELP')) {
      console.log('✅ Metrics endpoint working');
      console.log('📈 Sample metrics found:', response.body.split('\n').slice(0, 3).join('\n'));
      return true;
    } else {
      console.log('❌ Metrics endpoint failed:', response);
      return false;
    }
  } catch (error) {
    console.log('❌ Metrics endpoint error:', error.message);
    return false;
  }
}

async function testRequestTracing() {
  console.log('🔍 Testing request tracing...');
  try {
    const response = await makeRequest('/health');
    if (response.headers['x-request-id']) {
      console.log('✅ Request ID tracing working:', response.headers['x-request-id']);
      return true;
    } else {
      console.log('❌ Request ID tracing failed');
      return false;
    }
  } catch (error) {
    console.log('❌ Request tracing error:', error.message);
    return false;
  }
}

async function testErrorLogging() {
  console.log('🚨 Testing error logging...');
  try {
    // Попробуем вызвать ошибку на несуществующем endpoint
    const response = await makeRequest('/nonexistent');
    if (response.status === 404) {
      console.log('✅ Error handling working (404 as expected)');
      return true;
    } else {
      console.log('❌ Unexpected error response:', response);
      return false;
    }
  } catch (error) {
    console.log('❌ Error logging test error:', error.message);
    return false;
  }
}

async function main() {
  console.log('🚀 Starting observability smoke tests...\n');

  const results = [];

  // Проверяем endpoints
  results.push(await testHealth());
  results.push(await testReady());
  results.push(await testMetrics());
  results.push(await testRequestTracing());
  results.push(await testErrorLogging());

  console.log('\n📋 Test Results:');
  console.log('================');
  const passed = results.filter(Boolean).length;
  const total = results.length;

  console.log(`✅ Passed: ${passed}/${total}`);
  console.log(`❌ Failed: ${total - passed}/${total}`);

  if (passed === total) {
    console.log('\n🎉 All observability tests passed!');
    process.exit(0);
  } else {
    console.log('\n💥 Some tests failed. Check server logs and configuration.');
    process.exit(1);
  }
}

// Запуск только если сервер запущен
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { main, makeRequest };
