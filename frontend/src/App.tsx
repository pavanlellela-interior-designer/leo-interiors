import { lazy, Suspense } from "react";
import { domAnimation, LazyMotion, MotionConfig } from "framer-motion";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  AdminAuthProvider,
  AdminLogin,
  ForgotPasswordPage,
  RequireAdmin,
  ResetPasswordPage,
} from "./admin/Auth";
import { AdminLayout } from "./admin/AdminLayout";
import { PublicLayout } from "./components/PublicLayout";
import { PublicSite, type EnquiryPayload } from "./components/PublicSite";
import { apiUrl } from "./lib/apiUrl";

const AboutPage = lazy(() =>
  import("./pages/AboutPage").then((module) => ({ default: module.AboutPage })),
);
const ContactPage = lazy(() =>
  import("./pages/ContactPage").then((module) => ({ default: module.ContactPage })),
);
const ProjectDetailPage = lazy(() =>
  import("./pages/ProjectDetailPage").then((module) => ({
    default: module.ProjectDetailPage,
  })),
);
const ProjectsPage = lazy(() =>
  import("./pages/ProjectsPage").then((module) => ({ default: module.ProjectsPage })),
);
const ServicesPage = lazy(() =>
  import("./pages/ServicesPage").then((module) => ({ default: module.ServicesPage })),
);
const DashboardPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.DashboardPage })),
);
const ClientListPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.ClientListPage })),
);
const ClientFormPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.ClientFormPage })),
);
const ClientDetailPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.ClientDetailPage })),
);
const EnquiryListPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.EnquiryListPage })),
);
const EnquiryDetailPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.EnquiryDetailPage })),
);
const ProjectListPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.ProjectListPage })),
);
const ProjectFormPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.ProjectFormPage })),
);
const FollowUpListPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.FollowUpListPage })),
);
const FollowUpFormPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.FollowUpFormPage })),
);
const ReportsPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.ReportsPage })),
);
const SettingsPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.SettingsPage })),
);
const NotificationsPage = lazy(() =>
  import("./admin/AdminPages").then((module) => ({ default: module.NotificationsPage })),
);
const MyProfilePage = lazy(() =>
  import("./admin/PersonalAdminPages").then((module) => ({ default: module.MyProfilePage })),
);
const PortfolioListPage = lazy(() =>
  import("./admin/PersonalAdminPages").then((module) => ({ default: module.PortfolioListPage })),
);
const PortfolioFormPage = lazy(() =>
  import("./admin/PersonalAdminPages").then((module) => ({ default: module.PortfolioFormPage })),
);
const ServicesAdminPage = lazy(() =>
  import("./admin/PersonalAdminPages").then((module) => ({ default: module.ServicesAdminPage })),
);

async function saveEnquiry(payload: EnquiryPayload) {
  const response = await fetch(apiUrl("/api/enquiries"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      space_type: payload.spaceType,
      message: payload.message,
      budget_estimate: payload.budgetEstimate,
      consent: payload.consent,
      website: payload.website,
    }),
  });
  if (!response.ok) {
    let message = "Your enquiry could not be saved.";
    try {
      const result = await response.json() as { detail?: string };
      message = result.detail || message;
    } catch {
      message = `Your enquiry could not be saved (HTTP ${response.status}).`;
    }
    throw new Error(message);
  }
}

function App() {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<PublicSite onSubmitEnquiry={saveEnquiry} />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:slug" element={<ProjectDetailPage />} />
            <Route
              path="contact"
              element={<ContactPage onSubmitEnquiry={saveEnquiry} />}
            />
          </Route>
          <Route path="/admin/*" element={<AdminRouter />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </MotionConfig>
    </LazyMotion>
  );
}

function AdminRouter() {
  return (
    <AdminAuthProvider>
      <Suspense fallback={<main className="admin-screen"><p>Loading studio workspace…</p></main>}>
        <Routes>
          <Route index element={<AdminLogin />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="clients" element={<ClientListPage />} />
            <Route path="clients/new" element={<ClientFormPage />} />
            <Route path="clients/:id" element={<ClientDetailPage />} />
            <Route path="enquiries" element={<EnquiryListPage />} />
            <Route path="enquiries/:id" element={<EnquiryDetailPage />} />
            <Route path="projects" element={<ProjectListPage />} />
            <Route path="projects/new" element={<ProjectFormPage />} />
            <Route path="projects/:id" element={<ProjectFormPage />} />
            <Route path="profile" element={<MyProfilePage />} />
            <Route path="portfolio" element={<PortfolioListPage />} />
            <Route path="portfolio/new" element={<PortfolioFormPage />} />
            <Route path="portfolio/:id" element={<PortfolioFormPage />} />
            <Route path="services" element={<ServicesAdminPage />} />
            <Route path="follow-ups" element={<FollowUpListPage />} />
            <Route path="follow-ups/new" element={<FollowUpFormPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
    </AdminAuthProvider>
  );
}

export default App;
