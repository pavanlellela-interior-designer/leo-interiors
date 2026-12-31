import type {
  Designer,
  DesignerInput,
  DesignerPortfolioImage,
  DesignerStats,
  ProjectDesigner,
  ProjectDesignerAssignment,
  ProjectDesignerOption,
} from "../designers/types";

export const CLIENT_STATUSES = ["Lead", "Active", "Completed", "Archived"] as const;
export const ENQUIRY_STATUSES = [
  "New",
  "Contacted",
  "Follow-up Required",
  "Site Visit Scheduled",
  "Quotation Sent",
  "Negotiation",
  "Converted",
  "Rejected",
] as const;
export const PROJECT_STATUSES = [
  "Planning",
  "Design Phase",
  "Approval Pending",
  "In Progress",
  "On Hold",
  "Completed",
] as const;

export type ClientStatus = (typeof CLIENT_STATUSES)[number];
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface AdminSession {
  id: string;
  email: string;
  role: "admin" | "staff";
  permissions: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  title: string;
  is_active: boolean;
  created_at: string;
}

export interface Client {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  space_type: string;
  property_location: string;
  property_type: string;
  budget_estimate: string | null;
  preferred_style: string;
  message: string;
  source: "website" | "manual";
  status: ClientStatus;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientPage {
  items: Client[];
  total: number;
}

export interface Enquiry {
  id: string;
  client_id: string;
  status: EnquiryStatus;
  consent_at: string | null;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  follow_up_date: string | null;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
  client: Client;
}

export interface Project {
  id: string;
  client_id: string;
  client_name: string;
  name: string;
  description: string;
  status: ProjectStatus;
  progress: number;
  budget: number | null;
  start_date: string | null;
  expected_completion_date: string | null;
  public_slug: string | null;
  designers: ProjectDesigner[];
  created_at: string;
  updated_at: string;
}

export interface FollowUp {
  id: string;
  client_id: string;
  enquiry_id: string | null;
  assigned_staff_id: string | null;
  scheduled_at: string;
  note: string;
  completed_at: string | null;
  client_name: string;
}

export interface ClientNote {
  id: string;
  client_id: string;
  enquiry_id: string | null;
  admin_id: string;
  note: string;
  created_at: string;
}

export interface ClientFile {
  id: string;
  client_id: string;
  project_id: string | null;
  file_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
  download_url: string;
}

export interface ProjectImage {
  id: string;
  project_id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
  download_url: string;
}

export interface DashboardData {
  total_clients: number;
  new_enquiries: number;
  pending_enquiries: number;
  contacted_clients: number;
  active_projects: number;
  completed_projects: number;
  total_estimated_project_value: number;
  total_designers: number;
  active_designers: number;
  assigned_designer_projects: number;
  completed_designer_projects: number;
  current_designer_workload: number;
  portfolio_projects: number;
  published_portfolio_projects: number;
  recent_enquiries: Enquiry[];
  recently_added_clients: Client[];
  upcoming_follow_ups: FollowUp[];
  latest_projects: Project[];
}

export interface AdminUser {
  id: string;
  email: string;
  role: "admin" | "staff";
  is_active: boolean;
  created_at: string;
}

export type ClientInput = Omit<
  Client,
  "id" | "source" | "created_at" | "updated_at" | "assigned_staff_name"
>;
export type ProjectInput = Omit<
  Project,
  "id" | "client_name" | "created_at" | "updated_at"
>;

export type {
  Designer,
  DesignerInput,
  DesignerPortfolioImage,
  DesignerStats,
  ProjectDesigner,
  ProjectDesignerAssignment,
  ProjectDesignerOption,
};

