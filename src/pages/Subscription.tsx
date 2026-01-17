import { useEffect, useMemo, useState } from "react";
import Navigation from "@/components/Navigation";
import { useAuth } from "@/contexts/AuthContext";
import { walletApi, subscriptionApi } from "@/services/api";
import { subscriptionService } from "@/services/subscription";
import { notifications } from "@/utils/notifications";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { History, CreditCard, Wallet, Phone, MessageCircle } from "lucide-react";

interface WalletInfo {
  balance: number; // rubles
  balanceKopecks: number;
  transactions: {
    id: string;
    type: string;
    amount: number;
    amountRub?: number;
    createdAt: string;
    idempotencyKey?: string | null;
  }[];
}

const Subscription = () => {
  const { user } = useAuth();
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [topupAmount, setTopupAmount] = useState(300);
  const [topupLoading, setTopupLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [chatSubscriptionExpiry, setChatSubscriptionExpiry] = useState<Date | null>(null);
  const [chatSubscriptionPlan, setChatSubscriptionPlan] = useState<string>('');

  const rates = useMemo(
    () => [
      { label: "Звонок с Марком", price: "8₽ / мин", sub: "Списывается за полные минуты", icon: Phone },
      { label: "Чат с Марком", price: "99₽ / мес", sub: "Ежемесячная подписка", icon: MessageCircle },
    ],
    []
  );

  const loadWallet = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await walletApi.getWallet(user?.id);
      setWallet(data);
      setError(null);
    } catch (err: any) {
      console.error("Failed to load wallet:", err);
      setError("Не удалось загрузить кошелек");
    } finally {
      setLoading(false);
    }
  };

  const getSubscriptionDisplayName = (plan: string) => {
    switch (plan) {
      case 'premium':
        return 'Премиум подписка';
      case 'trial_3_days':
        return 'Пробная подписка';
      case 'chat_monthly':
        return 'Ежемесячная подписка';
      default:
        return 'Активная подписка';
    }
  };

  const checkChatSubscription = async () => {
    if (!user) return;

    try {
      const subscription = await subscriptionService.getUserSubscription(user.id);
      console.log('Checking chat subscription:', subscription);
      // Проверяем любую активную подписку, которая дает доступ к чату
      // (premium, trial_3_days, или chat_monthly)
      if (subscription && subscription.status === 'active' &&
          ['premium', 'trial_3_days', 'chat_monthly'].includes(subscription.plan) &&
          subscription.expiresAt) {
        const expiryDate = new Date(subscription.expiresAt);
        console.log('Subscription is active, expires:', expiryDate);
        if (expiryDate > new Date()) {
          setChatSubscriptionExpiry(expiryDate);
          setChatSubscriptionPlan(subscription.plan);
          console.log('Set expiry date:', expiryDate, 'plan:', subscription.plan);
        } else {
          setChatSubscriptionExpiry(null);
          setChatSubscriptionPlan('');
          console.log('Subscription expired');
        }
      } else {
        setChatSubscriptionExpiry(null);
        setChatSubscriptionPlan('');
        console.log('No active subscription found');
      }
    } catch (error) {
      console.error('Error checking chat subscription:', error);
      setChatSubscriptionExpiry(null);
    }
  };

  const handleTopUp = async () => {
    if (!user) return;
    if (topupAmount <= 0) {
      setError("Введите сумму больше 0");
      return;
    }

    const requestData = {
          amount: {
            value: topupAmount.toFixed(2),
            currency: "RUB",
          },
          confirmation: {
            type: "redirect",
            return_url: `${window.location.origin}/subscription?payment=success`,
          },
          description: `Пополнение кошелька на ${topupAmount.toFixed(2)}₽`,
          metadata: {
            userId: user?.id,
            type: "wallet_topup",
            amountRub: topupAmount,
          },
          receipt: {
            customer: {
              email: user?.email || "customer@windexs.ru",
            },
            items: [
              {
                description: `Пополнение кошелька (${topupAmount.toFixed(2)}₽)`,
                quantity: 1,
                amount: {
                  value: topupAmount.toFixed(2),
                  currency: "RUB",
                },
                vat_code: 1,
                payment_subject: "service",
                payment_mode: "full_payment",
              },
            ],
          },
    };

    try {
      setTopupLoading(true);
      setError(null);

      // Создаем платёж в ЮMoney/ЮKassa и уходим на redirect
      const response = await fetch("/api/payments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || "Payment creation failed");
      }

      const payment = await response.json();

      if (!payment || typeof payment !== 'object') {
        throw new Error("Invalid payment response format");
      }

      // Check if it's an error response
      if (payment.ok === false) {
        throw new Error(payment.error?.message || "Payment creation failed");
      }

      // Сохраняем ID платежа для последующей верификации после возврата
      if (payment?.data?.paymentId) {
        localStorage.setItem("pending_payment_id", payment.data.paymentId);
        localStorage.setItem("pending_payment_user", user?.id);
      }

      const redirectUrl = payment?.data?.paymentUrl;
      console.log("Redirect URL:", redirectUrl);
      console.log("Redirect URL type:", typeof redirectUrl);
      console.log("Redirect URL starts with http:", redirectUrl?.startsWith('http'));

      if (redirectUrl && typeof redirectUrl === 'string' && redirectUrl.startsWith('http')) {
        console.log("Redirecting to:", redirectUrl);

        // Try different redirect methods
        try {
          // Method 1: Direct location change
          window.location.assign(redirectUrl);
          return;
        } catch (redirectError) {
          console.error("Direct redirect failed:", redirectError);

          try {
            // Method 2: Open in new window
            const newWindow = window.open(redirectUrl, '_blank');
            if (newWindow) {
              setError("Оплата открыта в новом окне. После оплаты вернитесь на эту страницу.");
              return;
            }
          } catch (windowError) {
            console.error("New window failed:", windowError);
          }

          // Method 3: Show link to user
          setError(`Не удалось автоматически перейти к оплате. Откройте эту ссылку в браузере: ${redirectUrl}`);
        return;
        }
      }

      // Если по какой-то причине нет redirect URL
      console.error("No redirect URL found in payment response");
      console.error("Full payment response:", payment);
      setError("Не удалось получить ссылку на оплату. Попробуйте обновить страницу и попробовать снова.");
    } catch (err: any) {
      console.error("Top-up failed:", err);
      console.error("Error type:", err.constructor.name);
      console.error("Error message:", err.message);

      if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
        setError("Проблема с подключением к серверу. Проверьте интернет-соединение.");
      } else if (err.message.includes('non-JSON response')) {
        setError("Ошибка сервера. Попробуйте обновить страницу.");
      } else {
        setError("Не удалось пополнить кошелек: " + err.message);
      }
    } finally {
      setTopupLoading(false);
    }
  };

  const handlePurchaseChat = async () => {
    if (!user) {
      setError("Необходимо войти в систему");
      return;
    }

    const CHAT_SUBSCRIPTION_PRICE = 99; // 99 рублей за месяц

    try {
      setPurchaseLoading(true);
      setError(null);

      // Проверяем баланс
      const walletData = await walletApi.getWallet(user.id);
      const balance = walletData?.balance || 0;

      if (balance < CHAT_SUBSCRIPTION_PRICE) {
        setError(`Недостаточно средств. На балансе ${balance.toFixed(2)}₽, нужно ${CHAT_SUBSCRIPTION_PRICE}₽`);
        return;
      }

      // Списываем деньги
      const idempotencyKey = `chat_subscription_${user.id}_${Date.now()}`;
      await walletApi.debit(user.id, CHAT_SUBSCRIPTION_PRICE, 'chat_subscription', idempotencyKey);

      // Создаем подписку на чат в базе данных
      await subscriptionService.createChatSubscription(user.id);

      // Обновляем баланс и статус подписки
      await loadWallet();
      await checkChatSubscription();

      // Получаем дату окончания подписки
      const subscription = await subscriptionService.getUserSubscription(user.id);
      const expiresAt = subscription?.expiresAt ? new Date(subscription.expiresAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      // Показываем успех с информацией о сроке действия
      const expiryDate = expiresAt.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

      notifications.success(
        "Подписка на чат активирована!",
        `Теперь вы можете общаться с Марком. Подписка активна до ${expiryDate}.`
      );

      // Небольшая задержка перед перенаправлением, чтобы пользователь увидел уведомление
      setTimeout(() => {
        window.location.href = '/chat';
      }, 2000);

    } catch (err: any) {
      console.error("Chat purchase failed:", err);

      if (err.message?.includes('insufficient') || err.status === 402) {
        setError("Недостаточно средств на балансе");
      } else if (err.message?.includes('subscription') || err.message?.includes('already')) {
        setError("У вас уже есть активная подписка на чат");
        window.location.href = '/chat';
      } else {
        setError("Не удалось оформить подписку: " + (err.message || "Неизвестная ошибка"));
      }
    } finally {
      setPurchaseLoading(false);
    }
  };

  // Проверяем статус платежа после возврата с redirect (fallback, если вебхук не сработал)
  useEffect(() => {
    const verifyPayment = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const paymentStatus = urlParams.get("payment");
      const pendingPaymentId = localStorage.getItem("pending_payment_id");
      const pendingPaymentUser = localStorage.getItem("pending_payment_user");

      if (paymentStatus === "success" && pendingPaymentId && pendingPaymentUser && user && user.id === pendingPaymentUser) {
        try {
          setTopupLoading(true);
          await fetch(`/api/payments/status?paymentId=${encodeURIComponent(pendingPaymentId)}`);
          // После возможного дозачисления обновляем баланс
          await loadWallet();
        } catch (e) {
          console.error("Payment status check error", e);
        } finally {
          setTopupLoading(false);
          localStorage.removeItem("pending_payment_id");
          localStorage.removeItem("pending_payment_user");
        }
      }
    };

    const initializeData = async () => {
      await verifyPayment();
      await loadWallet();
      await checkChatSubscription();
    };

    initializeData();
  }, [user]);

  return (
    <div className="min-h-screen bg-calm-gradient">
      <Navigation />

      <div className="pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-5xl space-y-8">
          <div className="text-center space-y-3">
            <Badge className="px-3 py-1 bg-primary/10 text-primary border border-primary/20">
              Кошелёк и тарифы
            </Badge>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground">Тарифы и оплата</h1>
            <p className="text-muted-foreground">
              Звонок: 8₽/мин • Чат: подписка 99₽/мес. Пополните кошелёк и общайтесь без ограничений.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-6 border-2 border-border shadow-soft">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-semibold">Баланс</h2>
                </div>
                {loading ? (
                  <span className="text-muted-foreground text-sm">Загрузка...</span>
                ) : (
                  <span className="text-2xl font-bold">{typeof wallet?.balance === 'number' ? `${wallet.balance.toFixed(2)}₽` : "--"}</span>
                )}
              </div>
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    min={1}
                    value={topupAmount}
                    onChange={(e) => setTopupAmount(Number(e.target.value))}
                    className="flex-1"
                    placeholder="Сумма пополнения"
                  />
                  <Button onClick={handleTopUp} disabled={topupLoading || !user}>
                    {topupLoading ? "Пополняем..." : "Пополнить"}
                  </Button>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {[100, 300, 500, 1000].map((v) => (
                    <Button key={v} variant="outline" size="sm" onClick={() => setTopupAmount(v)}>
                      +{v}₽
                    </Button>
                  ))}
                </div>
                {error && <div className="text-sm text-destructive">{error}</div>}
              </div>
            </Card>

            <Card className="p-6 border-2 border-border shadow-soft">
              <div className="flex items-center gap-2 mb-4">
                <CreditCard className="w-5 h-5 text-primary" />
                <h2 className="text-xl font-semibold">Тарифы (поминутно)</h2>
              </div>
              <div className="space-y-3">
                {rates.map((rate) => {
                  const Icon = rate.icon;
                  const isChatSubscription = rate.label === "Чат с Марком";

                  return (
                    <div key={rate.label} className="flex items-center justify-between p-3 rounded-lg bg-muted/60">
                      <div className="flex items-center gap-3">
                        <Icon className="w-5 h-5 text-primary" />
                        <div>
                          <div className="font-medium">{rate.label}</div>
                          <div className="text-sm text-muted-foreground">{rate.sub}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-lg font-semibold whitespace-nowrap">{rate.price}</div>
                        {isChatSubscription && (
                          chatSubscriptionExpiry ? (
                            <div className="text-sm text-muted-foreground ml-2">
                              <div className="font-medium text-green-600">{getSubscriptionDisplayName(chatSubscriptionPlan)}</div>
                              <div>до {chatSubscriptionExpiry.toLocaleDateString('ru-RU', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric'
                              })}</div>
                              {console.log('Rendering expiry:', chatSubscriptionExpiry, 'plan:', chatSubscriptionPlan)}
                            </div>
                          ) : (
                            <Button
                              onClick={() => handlePurchaseChat()}
                              disabled={purchaseLoading || !user}
                              size="sm"
                              className="ml-2"
                            >
                              {purchaseLoading ? "Покупка..." : "Купить"}
                            </Button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card className="p-6 border-2 border-border shadow-soft">
            <div className="flex items-center gap-2 mb-4">
              <History className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-semibold">История транзакций</h2>
            </div>
            {wallet?.transactions?.length ? (
              <div className="space-y-2">
                {wallet.transactions.map((tx) => (
                  <div key={tx?.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {tx.type === 'topup' ? 'Пополнение' : 'Списание'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(tx.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className={tx.type === 'topup' ? 'text-green-600 font-semibold' : 'text-destructive font-semibold'}>
                      {tx.type === 'topup' ? '+' : '-'}
                      {typeof tx.amount === 'number' ? (tx.amountRub ?? tx.amount / 100).toFixed(2) : '0.00'}₽
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted-foreground text-sm">Пока нет операций</div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Subscription;
