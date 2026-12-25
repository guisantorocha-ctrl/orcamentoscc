// @ts-ignore - QueryClient is exported in @tanstack/react-query v5
import { QueryClientProvider } from "@tanstack/react-query";
// @ts-ignore
import { QueryClient } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { UserRoleProvider, useUserRole } from "./hooks/useUserRole";
import { RoleGuard } from "./components/RoleGuard";
import Index from "./pages/Index.tsx";
import Login from "./pages/Login.tsx";
import ClientsPage from "./pages/ClientsPage.tsx";
import QuotesPage from "./pages/QuotesPage.tsx";
import RenewalsPage from "./pages/RenewalsPage";
import AssetsPage from "./pages/AssetsPage";
import ReturnsPage from "./pages/ReturnsPage.tsx";
import FinancePage from "./pages/FinancePage.tsx";
import DashboardPage from "./pages/DashboardPage.tsx";
import UsersPage from "./pages/UsersPage.tsx";
import AccountPage from "./pages/AccountPage.tsx";
import RoutesPage from "./pages/RoutesPage.tsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.tsx";
import NotFound from "./pages/NotFound.tsx";
import ContractsPage from "./pages/ContractsPage.tsx";
import ContractNewPage from "./pages/ContractNewPage.tsx";
import ContractDetailPage from "./pages/ContractDetailPage.tsx";
import CrmPage from "./pages/CrmPage.tsx";
import PriceListPage from "./pages/PriceListPage.tsx";
import PlanPage from "./pages/PlanPage.tsx";
import PlatformAdminPage from "./pages/PlatformAdminPage.tsx";
import SignContractPage from "./pages/SignContractPage.tsx";
import RegisterClientPage from "./pages/RegisterClientPage.tsx";
import PickupRequestsPage from "./pages/PickupRequestsPage";
import DriverPage from "./pages/DriverPage";
import SettingsPage from "./pages/SettingsPage";
import ReportsPage from "./pages/ReportsPage";
import { SubscriptionGate } from "./components/saas/SubscriptionGate";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60 * 1000,
      gcTime: Infinity,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const { isDriverOnly, loading: roleLoading } = useUserRole();
  const { pathname } = useLocation();

  if (loading || roleLoading) {
    return null;
  }

  if (!user) {
    return <Navigate to={pathname.startsWith("/motorista") ? "/motorista/login" : "/login"} replace />;
  }

  if (isDriverOnly && pathname !== "/motorista") return <Navigate to="/motorista" replace />;
  return <SubscriptionGate>{children}</SubscriptionGate>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <UserRoleProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/motorista/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/assinar/:token" element={<SignContractPage />} />
          <Route path="/cadastro/:token" element={<RegisterClientPage />} />
          <Route path="/" element={
            <ProtectedRoute>
              <RoleGuard module="catalog"><Index /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/clientes" element={
            <ProtectedRoute>
              <RoleGuard module="clients"><ClientsPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/orcamentos" element={
            <ProtectedRoute>
              <RoleGuard module="quotes"><QuotesPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/devolucoes" element={
            <ProtectedRoute>
              <RoleGuard module="returns"><ReturnsPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/financeiro" element={
            <ProtectedRoute>
              <RoleGuard module="finance"><FinancePage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <RoleGuard module="dashboard"><DashboardPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/usuarios" element={
            <ProtectedRoute>
              <RoleGuard module="users"><UsersPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/conta" element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          } />
          <Route path="/contratos" element={
            <ProtectedRoute>
              <RoleGuard module="quotes"><ContractsPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/contratos/novo" element={
            <ProtectedRoute>
              <RoleGuard module="quotes"><ContractNewPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/renovacoes" element={<ProtectedRoute><RoleGuard module="quotes"><RenewalsPage /></RoleGuard></ProtectedRoute>} />
          <Route path="/patrimonio" element={<ProtectedRoute><RoleGuard module="catalog"><AssetsPage /></RoleGuard></ProtectedRoute>} />
          <Route path="/rotas" element={
            <ProtectedRoute>
              <RoleGuard module="returns"><RoutesPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/precos" element={
            <ProtectedRoute><PriceListPage /></ProtectedRoute>
          } />
          <Route path="/crm" element={
            <ProtectedRoute>
              <RoleGuard module="crm"><CrmPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/contratos/:id" element={
            <ProtectedRoute>
              <RoleGuard module="quotes"><ContractDetailPage /></RoleGuard>
            </ProtectedRoute>
          } />
          <Route path="/plano" element={<ProtectedRoute><PlanPage /></ProtectedRoute>} />
          <Route path="/plataforma" element={<ProtectedRoute><PlatformAdminPage /></ProtectedRoute>} />
          <Route path="/retiradas" element={<ProtectedRoute><RoleGuard module="pickups"><PickupRequestsPage /></RoleGuard></ProtectedRoute>} />
          <Route path="/motorista" element={<ProtectedRoute><RoleGuard module="driver"><DriverPage /></RoleGuard></ProtectedRoute>} />
          <Route path="/configuracoes" element={<ProtectedRoute><RoleGuard module="catalog"><SettingsPage /></RoleGuard></ProtectedRoute>} />
          <Route path="/relatorios" element={<ProtectedRoute><RoleGuard module="reports"><ReportsPage /></RoleGuard></ProtectedRoute>} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />

            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </UserRoleProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
