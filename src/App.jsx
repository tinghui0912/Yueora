import { lazy, Suspense, useEffect } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { startImportLifecycle } from '@/lib/importLifecycle';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/app-shell/AppShell';
import SettingsShell from '@/components/settings/SettingsShell';
import RouteLoading from '@/components/patterns/RouteLoading';

// Public (core paths eagerly loaded for fast first-paint)
import Landing from '@/pages/Landing';
import About from '@/pages/About';
import Pricing from '@/pages/Pricing';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import VerifyEmail from '@/pages/VerifyEmail';
import SharedScore from '@/pages/SharedScore';
import InviteAcceptance from '@/pages/InviteAcceptance';
import Terms from '@/pages/legal/Terms';
import Privacy from '@/pages/legal/Privacy';
import Copyright from '@/pages/legal/Copyright';

// App Core (Library & Practice Hub eager)
import Library from '@/pages/Library';
import PracticeHub from '@/pages/PracticeHub';
import Performances from '@/pages/Performances';
import AddScore from '@/pages/AddScore';
import Imports from '@/pages/Imports';
import ImportDetail from '@/pages/ImportDetail';
import PracticeHistory from '@/pages/PracticeHistory';
import PracticeProgress from '@/pages/PracticeProgress';
import Notifications from '@/pages/Notifications';
import Help from '@/pages/Help';
import HelpArticle from '@/pages/HelpArticle';
import ContactUs from '@/pages/ContactUs';
import { resolveLegacyContactCategory, sanitizeContactContext } from '@/lib/contactService';

// Code-split heavy workspaces & secondary flows
const DesignSystemPreview = lazy(() => import('@/pages/DesignSystemPreview'));
const ScoreDetail = lazy(() => import('@/pages/ScoreDetail'));
const PracticeSetup = lazy(() => import('@/pages/PracticeSetup'));
const PerformanceDetail = lazy(() => import('@/pages/PerformanceDetail'));
const Editor = lazy(() => import('@/pages/Editor'));
const PracticeSession = lazy(() => import('@/pages/PracticeSession'));
const PracticeSummary = lazy(() => import('@/pages/PracticeSummary'));
const RecognitionReview = lazy(() => import('@/pages/RecognitionReview'));

// Settings & Commercial code-split
const Plans = lazy(() => import('@/pages/Plans'));
const Settings = lazy(() => import('@/pages/Settings'));
const AccountSettings = lazy(() => import('@/pages/settings/AccountSettings'));
const SecuritySettings = lazy(() => import('@/pages/settings/SecuritySettings'));
const TwoFactorSettings = lazy(() => import('@/pages/settings/TwoFactorSettings'));
const PreferencesSettings = lazy(() => import('@/pages/settings/PreferencesSettings'));
const NotificationSettings = lazy(() => import('@/pages/settings/NotificationSettings'));
const SubscriptionSettings = lazy(() => import('@/pages/settings/SubscriptionSettings'));
const BillingSettings = lazy(() => import('@/pages/settings/BillingSettings'));
const PrivacySettings = lazy(() => import('@/pages/settings/PrivacySettings'));

// Commercial code-split
import CommercialFlowShell from '@/components/commercial/CommercialFlowShell';
const Checkout = lazy(() => import('@/pages/Checkout'));
const CheckoutSuccess = lazy(() => import('@/pages/CheckoutSuccess'));
const CheckoutCancelled = lazy(() => import('@/pages/CheckoutCancelled'));
const Mfa = lazy(() => import('@/pages/Mfa'));

function LegacyPaymentRedirect({ to }) {
  const { search, state } = useLocation();
  return <Navigate to={`${to}${search || ''}`} state={state} replace />;
}

function LegacyPlanRedirect() {
  const { state } = useLocation();
  return <Navigate to="/plans" state={state} replace />;
}

function LegacyContactRedirect({ defaultCategory = '' }) {
  const { search } = useLocation();
  const incoming = new URLSearchParams(search || '');
  const next = new URLSearchParams();

  const mappedCategory =
    resolveLegacyContactCategory(incoming.get('category') || incoming.get('type') || '') ||
    defaultCategory;
  if (mappedCategory) next.set('category', mappedCategory);

  const subject = (incoming.get('subject') || '').trim();
  if (subject) next.set('subject', subject);

  const ctx = sanitizeContactContext({
    sourceUrl: incoming.get('sourceUrl') || incoming.get('from') || '',
    pageTitle: incoming.get('pageTitle') || '',
  });
  if (ctx.sourceUrl) next.set('sourceUrl', ctx.sourceUrl);
  if (ctx.pageTitle) next.set('pageTitle', ctx.pageTitle);

  const qs = next.toString();
  return <Navigate to={`/contact${qs ? `?${qs}` : ''}`} replace />;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, navigateToLogin } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    return startImportLifecycle();
  }, [isAuthenticated]);

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-surface-canvas">
        <RouteLoading message="Preparing your music space…" />
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/help" element={<Help />} />
        <Route path="/help/:slug" element={<HelpArticle />} />
        <Route path="/contact" element={<ContactUs />} />
        <Route path="/feedback" element={<LegacyContactRedirect />} />
        <Route path="/support/new" element={<LegacyContactRedirect />} />
        <Route path="/support/access" element={<LegacyContactRedirect defaultCategory="account_signin" />} />
        <Route path="/support/requests" element={<Navigate to="/contact" replace />} />
        <Route path="/support/requests/:id" element={<Navigate to="/contact" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/mfa" element={<Mfa />} />
        <Route path="/s/:shareToken" element={<SharedScore />} />
        <Route path="/invite/:inviteToken" element={<InviteAcceptance />} />
        <Route path="/legal/terms" element={<Terms />} />
        <Route path="/legal/privacy" element={<Privacy />} />
        <Route path="/legal/acceptable-use" element={<Navigate to="/legal/terms#acceptable-use" replace />} />
        <Route path="/legal/copyright" element={<Copyright />} />

        {/* Authenticated */}
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          {/* App shell pages */}
          <Route element={<AppShell />}>
            <Route path="/library" element={<Library />} />
            <Route path="/score/:scoreId" element={<ScoreDetail />} />
            <Route path="/score/:scoreId/setup" element={<PracticeSetup />} />
            <Route path="/add-score" element={<AddScore />} />
            <Route path="/imports" element={<Imports />} />
            <Route path="/imports/:importId" element={<ImportDetail />} />
            <Route path="/practice" element={<PracticeHub />} />
            <Route path="/practice/history" element={<PracticeHistory />} />
            <Route path="/practice/progress" element={<PracticeProgress />} />
            <Route path="/performances" element={<Performances />} />
            <Route path="/performances/:performanceId" element={<PerformanceDetail />} />
            <Route path="/notifications" element={<Notifications />} />
            {import.meta.env.DEV && (
              <Route path="/design-system" element={<DesignSystemPreview />} />
            )}
          </Route>

          {/* Settings shell pages */}
          <Route element={<SettingsShell />}>
            <Route path="/settings" element={<Settings />}>
              <Route index element={<Navigate to="/settings/account" replace />} />
              <Route path="account" element={<AccountSettings />} />
              <Route path="security" element={<SecuritySettings />} />
              <Route path="security/two-factor" element={<TwoFactorSettings />} />
              <Route path="preferences" element={<PreferencesSettings />} />
              <Route path="notifications" element={<NotificationSettings />} />
              <Route path="subscription" element={<SubscriptionSettings />} />
              <Route path="billing" element={<BillingSettings />} />
              <Route path="plan" element={<LegacyPlanRedirect />} />
              <Route path="privacy" element={<PrivacySettings />} />
            </Route>
          </Route>

          {/* Commercial Flow: Plan Selection */}
          <Route element={<CommercialFlowShell mode="selection" />}>
            <Route path="/plans" element={<Plans />} />
          </Route>

          {/* Commercial Flow: Checkout */}
          <Route element={<CommercialFlowShell mode="checkout" />}>
            <Route path="/payment" element={<Checkout />} />
            <Route path="/payment/success" element={<CheckoutSuccess />} />
            <Route path="/payment/cancelled" element={<CheckoutCancelled />} />
            <Route path="/checkout" element={<LegacyPaymentRedirect to="/payment" />} />
            <Route path="/checkout/success" element={<LegacyPaymentRedirect to="/payment/success" />} />
            <Route path="/checkout/cancelled" element={<LegacyPaymentRedirect to="/payment/cancelled" />} />
          </Route>

          {/* Full-screen workspaces */}
          <Route path="/score/:scoreId/edit" element={<Editor />} />
          <Route path="/score/:scoreId/practice" element={<PracticeSession />} />
          <Route path="/review/:importId" element={<RecognitionReview />} />
          <Route path="/practice/:activityId/summary" element={<PracticeSummary />} />
        </Route>

        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;
