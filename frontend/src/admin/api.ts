import type {
  AdminSession,
  AdminUser,
  Client,
  ClientFile,
  ClientNote,
  ClientPage,
  DashboardData,
  Designer,
  DesignerInput,
  DesignerPortfolioImage,
  DesignerStats,
  Enquiry,
  FollowUp,
  Project,
  ProjectDesignerOption,
  ProjectImage,
  TeamMember,
} from "./types";
import type {
  PortfolioProject,
  StudioProfile,
  StudioService,
} from "../content/publicApi";
import { apiUrl, normalizeApiUrls } from "../lib/apiUrl";

interface ApiError {
  detail?: string | { msg?: string }[];
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(apiUrl(`/api${path}`), {
    ...init,
    headers,
    credentials: "include",
  });
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = (await response.json()) as ApiError;
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail)) {
        message = body.detail.map((item) => item.msg).filter(Boolean).join(" ");
      }
    } catch {
      // The response body may not be JSON.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return normalizeApiUrls((await response.json()) as T);
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

export const getSession = () => request<AdminSession>("/auth/me");

export const signIn = (email: string, password: string) =>
  request<AdminSession>("/auth/login", {
    method: "POST",
    body: jsonBody({ email, password }),
  });

export const signOut = () =>
  request<void>("/auth/logout", { method: "POST" });

export const requestPasswordReset = (email: string) =>
  request<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: jsonBody({ email }),
  });

export const resetPassword = (token: string, password: string) =>
  request<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: jsonBody({ token, password }),
  });

export const getDashboard = () => request<DashboardData>("/admin/dashboard");

export const getStudioProfile = () => request<StudioProfile>("/admin/profile");

export const updateStudioProfile = (input: Partial<StudioProfile>) =>
  request<StudioProfile>("/admin/profile", { method: "PATCH", body: jsonBody(input) });

export const uploadStudioProfilePhoto = (file: File) => {
  const body = new FormData();
  body.append("file", file);
  return request<StudioProfile>("/admin/profile/photo", { method: "POST", body });
};

export const deleteStudioProfilePhoto = () =>
  request<void>("/admin/profile/photo", { method: "DELETE" });

export const listStudioServices = () => request<StudioService[]>("/admin/services");

export const createStudioService = (input: Partial<StudioService>) =>
  request<StudioService>("/admin/services", { method: "POST", body: jsonBody(input) });

export const updateStudioService = (id: string, input: Partial<StudioService>) =>
  request<StudioService>(`/admin/services/${id}`, { method: "PATCH", body: jsonBody(input) });

export const deleteStudioService = (id: string) =>
  request<void>(`/admin/services/${id}`, { method: "DELETE" });

export const listPortfolioProjects = () =>
  request<PortfolioProject[]>("/admin/portfolio");

export const getPortfolioProject = (id: string) =>
  request<PortfolioProject>(`/admin/portfolio/${id}`);

export const createPortfolioProject = (input: Partial<PortfolioProject>) =>
  request<PortfolioProject>("/admin/portfolio", { method: "POST", body: jsonBody(input) });

export const updatePortfolioProject = (id: string, input: Partial<PortfolioProject>) =>
  request<PortfolioProject>(`/admin/portfolio/${id}`, { method: "PATCH", body: jsonBody(input) });

export const deletePortfolioProject = (id: string) =>
  request<void>(`/admin/portfolio/${id}`, { method: "DELETE" });

export const uploadPortfolioImage = (id: string, file: File) => {
  const body = new FormData();
  body.append("file", file);
  return request<PortfolioProject["images"][number]>(`/admin/portfolio/${id}/images`, {
    method: "POST",
    body,
  });
};

export const deletePortfolioImage = (id: string, imageId: string) =>
  request<void>(`/admin/portfolio/${id}/images/${imageId}`, { method: "DELETE" });

export const getDesignerStats = () => request<DesignerStats>("/admin/designers/dashboard");

export const listDesigners = () => request<Designer[]>("/admin/designers");

export const getDesigner = (id: string) => request<Designer>(`/admin/designers/${id}`);

export const createDesigner = (input: DesignerInput) =>
  request<Designer>("/admin/designers", { method: "POST", body: jsonBody(input) });

export const updateDesigner = (id: string, input: DesignerInput) =>
  request<Designer>(`/admin/designers/${id}`, { method: "PATCH", body: jsonBody(input) });

export const deleteDesigner = (id: string) =>
  request<void>(`/admin/designers/${id}`, { method: "DELETE" });

export const uploadDesignerPhoto = (id: string, file: File) => {
  const body = new FormData();
  body.append("file", file);
  return request<Designer>(`/admin/designers/${id}/photo`, { method: "POST", body });
};

export const deleteDesignerPhoto = (id: string) =>
  request<void>(`/admin/designers/${id}/photo`, { method: "DELETE" });

export const uploadDesignerPortfolioImage = (id: string, file: File) => {
  const body = new FormData();
  body.append("file", file);
  return request<DesignerPortfolioImage>(`/admin/designers/${id}/portfolio-images`, {
    method: "POST",
    body,
  });
};

export const deleteDesignerPortfolioImage = (id: string, imageId: string) =>
  request<void>(`/admin/designers/${id}/portfolio-images/${imageId}`, { method: "DELETE" });

export const getNotifications = () =>
  request<{ unread_count: number }>("/admin/notifications");

export function listClients(params: {
  search?: string;
  status?: string;
  sort?: string;
  offset?: number;
  limit?: number;
} = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  return request<ClientPage>(`/admin/clients${query.size ? `?${query}` : ""}`);
}

export const getClient = (id: string) => request<Client>(`/admin/clients/${id}`);

export const createClient = (input: Record<string, unknown>) =>
  request<Client>("/admin/clients", { method: "POST", body: jsonBody(input) });

export const updateClient = (id: string, input: Record<string, unknown>) =>
  request<Client>(`/admin/clients/${id}`, { method: "PATCH", body: jsonBody(input) });

export const deleteClient = (id: string) =>
  request<void>(`/admin/clients/${id}`, { method: "DELETE" });

export const getClientNotes = (id: string) =>
  request<ClientNote[]>(`/admin/clients/${id}/notes`);

export const addClientNote = (id: string, note: string) =>
  request<ClientNote>(`/admin/clients/${id}/notes`, {
    method: "POST",
    body: jsonBody({ note }),
  });

export const addEnquiryNote = (id: string, note: string) =>
  request<ClientNote>(`/admin/enquiries/${id}/notes`, {
    method: "POST",
    body: jsonBody({ note }),
  });

export const listEnquiryNotes = (id: string) =>
  request<ClientNote[]>(`/admin/enquiries/${id}/notes`);

export function listEnquiries(params: { search?: string; status?: string } = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.status) query.set("status", params.status);
  return request<Enquiry[]>(`/admin/enquiries${query.size ? `?${query}` : ""}`);
}

export const getEnquiry = (id: string) => request<Enquiry>(`/admin/enquiries/${id}`);

export const updateEnquiry = (id: string, input: Record<string, unknown>) =>
  request<Enquiry>(`/admin/enquiries/${id}`, { method: "PATCH", body: jsonBody(input) });

export const convertEnquiry = (id: string, status = "Active") =>
  request<Client>(`/admin/enquiries/${id}/convert`, {
    method: "POST",
    body: jsonBody({ status }),
  });

export const deleteEnquiry = (id: string) =>
  request<void>(`/admin/enquiries/${id}`, { method: "DELETE" });

export function listProjects(params: { status?: string; client_id?: string } = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.client_id) query.set("client_id", params.client_id);
  return request<Project[]>(`/admin/projects${query.size ? `?${query}` : ""}`);
}

export const listProjectDesignerOptions = () =>
  request<ProjectDesignerOption[]>("/admin/projects/designer-options");

export const createProject = (input: Record<string, unknown>) =>
  request<Project>("/admin/projects", { method: "POST", body: jsonBody(input) });

export const updateProject = (id: string, input: Record<string, unknown>) =>
  request<Project>(`/admin/projects/${id}`, { method: "PATCH", body: jsonBody(input) });

export const deleteProject = (id: string) =>
  request<void>(`/admin/projects/${id}`, { method: "DELETE" });

export const listProjectImages = (projectId: string) =>
  request<ProjectImage[]>(`/admin/projects/${projectId}/images`);

export const uploadProjectImage = (projectId: string, file: File) => {
  const body = new FormData();
  body.append("file", file);
  return request<ProjectImage>(`/admin/projects/${projectId}/images`, {
    method: "POST",
    body,
  });
};

export const deleteProjectImage = (projectId: string, imageId: string) =>
  request<void>(`/admin/projects/${projectId}/images/${imageId}`, { method: "DELETE" });

export const listFollowUps = (includeCompleted = false) =>
  request<FollowUp[]>(`/admin/follow-ups?include_completed=${includeCompleted}`);

export const createFollowUp = (input: Record<string, unknown>) =>
  request<FollowUp>("/admin/follow-ups", { method: "POST", body: jsonBody(input) });

export const updateFollowUp = (id: string, input: Record<string, unknown>) =>
  request<FollowUp>(`/admin/follow-ups/${id}`, { method: "PATCH", body: jsonBody(input) });

export const deleteFollowUp = (id: string) =>
  request<void>(`/admin/follow-ups/${id}`, { method: "DELETE" });

export const listTeam = (includeInactive = false) =>
  request<TeamMember[]>(`/admin/team?include_inactive=${includeInactive}`);

export const createTeamMember = (input: Record<string, unknown>) =>
  request<TeamMember>("/admin/team", { method: "POST", body: jsonBody(input) });

export const updateTeamMember = (id: string, input: Record<string, unknown>) =>
  request<TeamMember>(`/admin/team/${id}`, { method: "PATCH", body: jsonBody(input) });

export const listAdminUsers = () => request<AdminUser[]>("/admin/team/admin-users");

export const createAdminUser = (input: Record<string, unknown>) =>
  request<AdminUser>("/admin/team/admin-users", { method: "POST", body: jsonBody(input) });

export const updateAdminUser = (id: string, input: Record<string, unknown>) =>
  request<AdminUser>(`/admin/team/admin-users/${id}`, { method: "PATCH", body: jsonBody(input) });

export const listClientFiles = (clientId: string) =>
  request<ClientFile[]>(`/admin/clients/${clientId}/files`);

export const uploadClientFile = (clientId: string, file: File) => {
  const body = new FormData();
  body.append("file", file);
  return request<ClientFile>(`/admin/clients/${clientId}/files`, { method: "POST", body });
};

export const deleteClientFile = (id: string) =>
  request<void>(`/admin/files/${id}`, { method: "DELETE" });

export const getReportSummary = () => request<{
  enquiries_by_status: Record<string, number>;
  projects_by_status: Record<string, number>;
  project_value_added_this_month: number;
  generated_at: string;
}>("/admin/reports/summary");

export async function downloadCsv(path: string, filename: string): Promise<void> {
  const response = await fetch(apiUrl(`/api${path}`), { credentials: "include" });
  if (!response.ok) throw new Error(`Could not download report (${response.status}).`);
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function protectedFileUrl(path: string): string {
  return apiUrl(`/api${path}`);
}
