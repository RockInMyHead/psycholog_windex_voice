// Единый экспорт всех схем базы данных
// Это единственный источник истины для структуры БД

export { users } from './users';
export { wallets } from './wallets';
export { walletTransactions } from './walletTransactions';
export { chatSessions } from './chatSessions';
export { chatMessages } from './chatMessages';
export { audioCalls } from './audioCalls';
export { meditationSessions } from './meditationSessions';
export { quotes } from './quotes';
export { quoteViews } from './quoteViews';
export { userStats } from './userStats';
export { subscriptions } from './subscriptions';
export { userProfiles } from './userProfiles';
export { userMemories } from './userMemories';
export { payments } from './payments';
export { pendingPayments } from './pendingPayments';
export { processedWebhookEvents } from './processedWebhookEvents';
export { conversationHistory } from './conversationHistory';
export { sessions } from './sessions';
export { voiceSessions } from './voiceSessions';