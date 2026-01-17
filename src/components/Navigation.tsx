import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, X, Home, MessageCircle, Phone, Lightbulb, PlayCircle, User, LogOut, Wind } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { walletApi } from "@/services/api";
import { useMobile } from "@/hooks/use-mobile";

const Navigation = () => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const isMobile = useMobile();

  // Основные вкладки для bottom navigation (максимум 5)
  const mainNavItems = [
    { path: "/", label: "Главная", icon: Home, mobile: true },
    { path: "/chat", label: "Чат", icon: MessageCircle, mobile: true },
    { path: "/quotes", label: "Фразы", icon: Lightbulb, mobile: true },
    { path: "/meditations", label: "Медитации", icon: PlayCircle, mobile: true },
    { path: "/profile", label: "Профиль", icon: User, mobile: true },
  ];

  // Все вкладки для desktop/sidebar
  const allNavItems = [
    ...mainNavItems,
    { path: "/audio", label: "Звонок", icon: Phone, mobile: false },
  ];

  useEffect(() => {
    const loadWallet = async () => {
      if (!user) return;
      try {
        setWalletLoading(true);
        const data = await walletApi.getWallet(user?.id);
        setWalletBalance(data?.balance);
      } catch (error) {
        console.error('Failed to load wallet balance:', error);
      } finally {
        setWalletLoading(false);
      }
    };
    loadWallet();
  }, [user]);

  const goToTopUp = () => {
    navigate('/subscription');
  };

  return (
    <>
      {/* Skip to main content link for accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-md z-[60] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Перейти к основному содержимому
      </a>

      {/* Top Navigation - Desktop/Tablet */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border shadow-soft hidden md:block">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-10 h-10 rounded-full bg-hero-gradient flex items-center justify-center shadow-medium group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-sm">W</span>
              </div>
              <span className="text-xl font-bold text-foreground">Windexs-Психолог</span>
            </Link>

            {/* Desktop Navigation */}
            <div className="flex items-center gap-1">
              {allNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link key={item.path} to={item.path}>
                    <Button
                      variant="ghost"
                      className={cn(
                        "gap-2 transition-all hover:bg-primary/10 hover:text-black",
                        isActive && "bg-primary/10 text-primary font-semibold"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </Button>
                  </Link>
                );
              })}
            </div>

            {/* Wallet indicator */}
            {user && (
              <div className="flex items-center gap-3 mx-4 px-3 py-1 rounded-full bg-muted/60 border border-border">
                <span className="text-sm text-muted-foreground">Кошелёк</span>
                <span className="font-semibold">{walletLoading ? '...' : typeof walletBalance === 'number' ? `${walletBalance.toFixed(2)}₽` : '--'}</span>
                <Button size="sm" variant="outline" onClick={goToTopUp}>Пополнить</Button>
              </div>
            )}

            {/* User Info & Logout */}
            {user && (
              <div className="flex items-center gap-3 ml-4 pl-4 border-l border-border">
                <div className="flex items-center gap-2 text-sm">
                  <User className="w-4 h-4 text-primary" />
                  <span className="text-muted-foreground">{user?.name || 'Пользователь'}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={logout}
                  className="gap-2 text-muted-foreground hover:text-black hover:bg-destructive/10"
                >
                  <LogOut className="w-4 h-4" />
                  Выйти
                </Button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Mobile Top Bar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border shadow-soft md:hidden">
        <div className="flex items-center justify-between h-14 px-4">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-full bg-hero-gradient flex items-center justify-center shadow-medium group-hover:scale-110 transition-transform">
              <span className="text-white font-bold text-xs">W</span>
            </div>
            <span className="text-lg font-bold text-foreground">Windexs-Психолог</span>
          </Link>

          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(!isOpen)}
            className="h-8 w-8"
            aria-label={isOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
        </div>

        {/* Mobile Dropdown Menu */}
        {isOpen && (
          <div
            className="absolute top-full left-0 right-0 bg-background/95 backdrop-blur-lg border-b border-border shadow-soft animate-fade-in"
            role="menu"
            aria-label="Мобильное меню навигации"
          >
            <div className="px-4 py-3 space-y-1">
              {allNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsOpen(false)}
                  >
                    <Button
                      variant="ghost"
                      className={cn(
                        "w-full justify-start gap-3 h-12 hover:text-black",
                        isActive && "bg-primary/10 text-primary font-semibold"
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      {item.label}
                    </Button>
                  </Link>
                );
              })}

              {/* Mobile User Section */}
              {user && (
                <div className="mt-4 pt-4 border-t border-border">
                  <div className="flex items-center gap-3 mb-3 px-2">
                    <User className="w-5 h-5 text-primary" />
                    <span className="text-sm font-medium">{user?.name || 'Пользователь'}</span>
                  </div>
                  <div className="flex items-center justify-between px-2 mb-3">
                    <div className="text-sm text-muted-foreground">Кошелёк</div>
                    <div className="font-semibold">{walletLoading ? '...' : typeof walletBalance === 'number' ? `${walletBalance.toFixed(2)}₽` : '--'}</div>
                  </div>
                  <div className="space-y-2 px-2">
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setIsOpen(false);
                        goToTopUp();
                      }}
                    >
                      Пополнить
                    </Button>
                    <Button
                      onClick={() => {
                        logout();
                        setIsOpen(false);
                      }}
                      variant="ghost"
                      className="w-full justify-start gap-3 text-muted-foreground hover:text-black hover:bg-destructive/10"
                    >
                      <LogOut className="w-5 h-5" />
                      Выйти
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-lg border-t border-border md:hidden pb-safe"
        role="navigation"
        aria-label="Основная навигация"
      >
        <div className="flex items-center justify-around h-16 px-2">
          {mainNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className="flex flex-col items-center justify-center flex-1 py-1"
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-10 w-10 rounded-lg transition-all",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-primary hover:bg-primary/5"
                  )}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon className={cn("w-5 h-5", isActive && "scale-110")} />
                </Button>
                <span className={cn(
                  "text-xs mt-1 transition-colors",
                  isActive ? "text-primary font-medium" : "text-muted-foreground"
                )}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
};

export default Navigation;
