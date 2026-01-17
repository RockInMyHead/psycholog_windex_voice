// Тестовый скрипт для проверки wallet debit API
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function testWalletDebit() {
  try {
    const { stdout, stderr } = await execAsync(`curl -s -X POST http://127.0.0.1:3000/api/wallet/debit -H 'Content-Type: application/json' -d '{"userId":"test-user","amount":0.10,"reason":"chat_token","idempotencyKey":"test123"}'`);

    console.log('Response:', stdout);
    if (stderr) console.error('Stderr:', stderr);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testWalletDebit();
