import { Suspense, lazy } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { PANEL_HOME, BUSINESS_ROLES } from './lib/panels'
import { Layout } from './components/Layout'
import { Protected } from './components/Protected'
import { ErrorBoundary } from './components/ErrorBoundary'
import { NotFound } from './pages/NotFound'

// Code splitting via React.lazy() to eliminate large monolithic bundles
const Member = lazy(() => import('./pages/Member'))
const MentorApplication = lazy(() => import('./pages/MentorApplication'))
function MyPanel() {
  const { user } = useAuth()
  return <Navigate replace to={PANEL_HOME[user.role] || '/app/settings'} />
}
const Studio = lazy(() => import('./pages/studio/Studio'))
const Survey = lazy(() => import('./pages/studio/Survey'))
const Landing = lazy(() => import('./pages/Landing').then((m) => ({ default: m.Landing })))
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })))
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Roadmap = lazy(() => import('./pages/Roadmap').then((m) => ({ default: m.Roadmap })))
const Modeler = lazy(() => import('./pages/Modeler').then((m) => ({ default: m.Modeler })))
const Toolkits = lazy(() => import('./pages/Toolkits').then((m) => ({ default: m.Toolkits })))
const Mentors = lazy(() => import('./pages/Mentors').then((m) => ({ default: m.Mentors })))
const ComplianceRadar = lazy(() => import('./pages/ComplianceRadar').then((m) => ({ default: m.ComplianceRadar })))
const Models = lazy(() => import('./pages/Models').then((m) => ({ default: m.Models })))
const ModelDetail = lazy(() => import('./pages/ModelDetail').then((m) => ({ default: m.ModelDetail })))
const Studies = lazy(() => import('./pages/Studies').then((m) => ({ default: m.Studies })))
const Outreach = lazy(() => import('./pages/Outreach').then((m) => ({ default: m.Outreach })))
const Regions = lazy(() => import('./pages/Regions').then((m) => ({ default: m.Regions })))
const Advisor = lazy(() => import('./pages/Advisor').then((m) => ({ default: m.Advisor })))
const AccountSettings = lazy(() => import('./pages/AccountSettings').then((m) => ({ default: m.AccountSettings })))
const Admin = lazy(() => import('./pages/Admin').then((m) => ({ default: m.Admin })))
const Terms = lazy(() => import('./pages/Terms').then((m) => ({ default: m.Terms })))
const Privacy = lazy(() => import('./pages/Privacy').then((m) => ({ default: m.Privacy })))
const RefundPolicy = lazy(() => import('./pages/RefundPolicy').then((m) => ({ default: m.RefundPolicy })))
const Contact = lazy(() => import('./pages/Contact').then((m) => ({ default: m.Contact })))
const Faq = lazy(() => import('./pages/Faq').then((m) => ({ default: m.Faq })))
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })))
import { CookieBanner } from './components/CookieBanner'

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-pine border-t-transparent dark:border-moss" />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/survey/:token" element={<Survey />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/about" element={<About />} />
          <Route path="/toolkits" element={<Toolkits publicView={true} />} />
          <Route path="/calculators" element={<Navigate to="/toolkits" replace />} />
          <Route
            path="/app"
            element={
              <Protected>
                <Layout />
              </Protected>
            }
          >
            <Route index element={<MyPanel />} />
            <Route
              path="founder"
              element={
                <Protected roles={['founder', 'sme_owner']}>
                  <Dashboard />
                </Protected>
              }
            />
            <Route
              path="consultant"
              element={
                <Protected roles={['consultant']}>
                  <Dashboard />
                </Protected>
              }
            />
            <Route
              path="member"
              element={
                <Protected roles={['member']}>
                  <Member />
                </Protected>
              }
            />
            <Route
              path="mentor"
              element={
                <Protected roles={['mentor', 'consultant']}>
                  <Mentors key="workspace" workspace />
                </Protected>
              }
            />
            <Route path="mentors/onboard" element={<MentorApplication />} />
            <Route
              element={
                <Protected roles={BUSINESS_ROLES}>
                  <Outlet />
                </Protected>
              }
            >
              <Route path="health" element={<Dashboard />} />
              <Route path="studio/:section?" element={<Studio />} />
              <Route path="roadmap" element={<Roadmap />} />
              <Route path="lab" element={<Modeler />} />

              <Route path="compliance" element={<ComplianceRadar />} />
              <Route path="models" element={<Models />} />
              <Route path="models/:id" element={<ModelDetail />} />
            </Route>
            <Route path="toolkits" element={<Toolkits />} />
            <Route path="mentors" element={<Mentors key="directory" />} />
            <Route path="studies" element={<Studies />} />
            {/* Backward compatibility alias: /app/case-study -> /app/studies */}
            <Route path="case-study" element={<Navigate to="/app/studies" replace />} />
            <Route path="outreach" element={<Outreach />} />
            <Route path="regions" element={<Regions />} />
            <Route path="advisor" element={<Advisor />} />
            <Route path="settings" element={<AccountSettings />} />
            <Route
              path="admin"
              element={
                <Protected roles={['admin']}>
                  <Admin />
                </Protected>
              }
            />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <CookieBanner />
    </ErrorBoundary>
  )
}
