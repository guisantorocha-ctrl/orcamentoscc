// @ts-ignore - QueryClient is exported in @tanstack/react-query v5
import { QueryClientProvider } from "@tanstack/react-query";
// @ts-ignore
import { QueryClient } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "./hooks/useAuth";
import { RoleGuard } from "./components/RoleGuard";
import Index from "./pages/Index.tsx";
import Login from "./pages/Login.tsx";
import ClientsPage from "./pages/ClientsPage.tsx";
import QuotesPage from "./pages/QuotesPage.tsx";
import ReturnsPage from "./pages/ReturnsPage.tsx";
import FinancePage from "./pages/FinancePage.tsx";
import DashboardPage from "./pages/DashboardPage.tsx";
import UsersPage from "./pages/UsersPage.tsx";
import AccountPage from "./pages/AccountPage.tsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.tsx";
import NotFound from "./pages/NotFound.tsx";
import { Loader2 } from "lucide-react";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-primary">
        <Loader2 className="w-10 h-10 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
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
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />

        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
