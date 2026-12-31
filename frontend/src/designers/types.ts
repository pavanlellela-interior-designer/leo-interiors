export interface DesignerPortfolioImage {
  id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
  download_url: string;
}

export interface PublicDesigner {
  slug: string;
  name: string;
  designation: string;
  experience_years: number;
  specialization: string;
  bio: string;
  philosophy: string;
  instagram_url: string;
  linkedin_url: string;
  profile_photo_url: string | null;
  portfolio_images: DesignerPortfolioImage[];
}

export interface Designer extends PublicDesigner {
  id: string;
  email: string | null;
  phone: string | null;
  is_active: boolean;
  is_public: boolean;
  created_at: string;
  projects_count: number;
  active_projects_count: number;
  completed_projects_count: number;
}

export interface DesignerStats {
  total_designers: number;
  active_designers: number;
  assigned_projects: number;
  completed_projects: number;
  current_workload: number;
}

export interface DesignerInput {
  name: string;
  designation: string;
  experience_years: number;
  specialization: string;
  bio: string;
  philosophy: string;
  email: string | null;
  phone: string | null;
  instagram_url: string;
  linkedin_url: string;
  is_active: boolean;
  is_public: boolean;
}

export interface ProjectDesignerAssignment {
  designer_id: string;
  responsibility: string;
}

export interface ProjectDesigner {
  designer_id: string;
  slug: string;
  name: string;
  designation: string;
  photo_url: string | null;
  responsibility: string;
  is_active: boolean;
  is_public: boolean;
}

export interface ProjectDesignerOption {
  id: string;
  name: string;
  designation: string;
  is_active: boolean;
  photo_url: string | null;
}
