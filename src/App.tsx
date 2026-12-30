import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { FeedbackProvider } from './components/Feedback'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { SettingsProvider } from './contexts/SettingsContext'
import { isAppMode } from './lib/appMode'
import { DashboardLayout } from './pages/DashboardLayout'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'
import { AccountPage } from './pages/dashboard/AccountPage'
import { ClientsPage } from './pages/dashboard/ClientsPage'
import { CobrancaPage } from './pages/dashboard/CobrancaPage'
import { FinancePage } from './pages/dashboard/FinancePage'
import { HomePage } from './pages/dashboard/HomePage'
import { MaterialsPage } from './pages/dashboard/MaterialsPage'
import { MorePage } from './pages/dashboard/MorePage'
import { ProductsPage } from './pages/dashboard/ProductsPage'
import { SaleFormPage } from './pages/dashboard/SaleFormPage'
import { SalePage } from './pages/dashboard/SalePage'
import { SalesPage } from './pages/dashboard/SalesPage'
import { UsersPage } from './pages/dashboard/UsersPage'

const MOVED: Record<string, string> = {
  orcamentos: 'vendas', 'pedidos-venda': 'vendas', catalogos: 'materiais', tabelas: 'materiais', documentacoes: 'materiais', perfil: 'conta',
}

function Entry() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return isAppMode() ? <Navigate to="/login" replace /> : <LandingPage />
}

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <FeedbackProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Entry />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
              <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
              <Route path="/verificar-email" element={<VerifyEmailPage />} />
              <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
                <Route index element={<HomePage />} />
                <Route path="vendas" element={<SalesPage />} />
                <Route path="vendas/nova" element={<SaleFormPage />} />
                <Route path="vendas/:id" element={<SalePage />} />
                <Route path="vendas/:id/editar" element={<SaleFormPage />} />
                <Route path="clientes/:id?" element={<ClientsPage />} />
                <Route path="produtos" element={<ProductsPage />} />
                <Route path="financeiro" element={<FinancePage />} />
                <Route path="materiais" element={<MaterialsPage />} />
                <Route path="conta" element={<AccountPage />} />
                <Route path="usuarios" element={<UsersPage />} />
                <Route path="mais" element={<MorePage />} />
                <Route path="cobranca" element={<CobrancaPage />} />
                {Object.entries(MOVED).map(([from, to]) => <Route key={from} path={from} element={<Navigate to={`/dashboard/${to}`} replace />} />)}
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </FeedbackProvider>
      </AuthProvider>
    </SettingsProvider>
  )
}
