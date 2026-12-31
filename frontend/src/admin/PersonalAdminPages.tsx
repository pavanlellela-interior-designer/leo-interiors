import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight, Plus, Save, Trash2, Upload } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createPortfolioProject,
  createStudioService,
  deletePortfolioImage,
  deletePortfolioProject,
  deleteStudioProfilePhoto,
  deleteStudioService,
  getPortfolioProject,
  getStudioProfile,
  listPortfolioProjects,
  listStudioServices,
  updatePortfolioProject,
  updateStudioProfile,
  updateStudioService,
  uploadPortfolioImage,
  uploadStudioProfilePhoto,
} from "./api";
import type { PortfolioProject, StudioProfile, StudioService } from "../content/publicApi";

function errorText(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

function PersonalHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div>
      {action}
    </div>
  );
}

function FormMessage({ message, error = false }: { message: string; error?: boolean }) {
  return message ? (
    <p className="form-status" data-state={error ? "error" : "success"} role={error ? "alert" : "status"}>
      {message}
    </p>
  ) : null;
}

type ProfileFields = Omit<StudioProfile, "photo_url" | "updated_at">;

export function MyProfilePage() {
  const [profile, setProfile] = useState<StudioProfile | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    getStudioProfile()
      .then((item) => {
        if (active) {
          setProfile(item);
          setSkillsText(item.skills.join(", "));
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(errorText(cause, "Could not load your profile."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const change = <K extends keyof ProfileFields>(field: K, value: ProfileFields[K]) => {
    setProfile((current) => current ? { ...current, [field]: value } : current);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    const {
      photo_url: _photoUrl,
      updated_at: _updatedAt,
      ...fields
    } = profile;
    try {
      const saved = await updateStudioProfile({
        ...fields,
        skills: skillsText.split(",").map((skill) => skill.trim()).filter(Boolean),
      });
      setProfile(saved);
      setSkillsText(saved.skills.join(", "));
      setNotice("Profile saved.");
    } catch (cause) {
      setError(errorText(cause, "Could not save your profile."));
    } finally {
      setSaving(false);
    }
  };

  const uploadPhoto = async (file?: File) => {
    if (!file) return;
    setError("");
    setNotice("");
    try {
      setProfile(await uploadStudioProfilePhoto(file));
      setNotice("Profile photograph updated.");
    } catch (cause) {
      setError(errorText(cause, "Could not upload the profile photograph."));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const removePhoto = async () => {
    if (!profile?.photo_url || !window.confirm("Remove the current profile photograph?")) return;
    setError("");
    setNotice("");
    try {
      await deleteStudioProfilePhoto();
      setProfile({ ...profile, photo_url: null });
      setNotice("Profile photograph removed.");
    } catch (cause) {
      setError(errorText(cause, "Could not remove the profile photograph."));
    }
  };

  if (loading) return <section className="admin-page"><p role="status">Loading profile…</p></section>;
  if (!profile) return <section className="admin-page"><FormMessage message={error || "Profile unavailable."} error /></section>;

  return (
    <section className="admin-page personal-admin-page">
      <PersonalHeading eyebrow="Personal brand" title="My profile" />
      <p className="admin-page-intro">Manage the personal details displayed on the LEO Interior Designer website.</p>
      <div className="admin-card admin-profile-photo-card">
        <div className="admin-profile-photo-preview">
          {profile.photo_url ? (
            <img src={`${profile.photo_url}${profile.photo_url.includes("?") ? "&" : "?"}v=${encodeURIComponent(profile.updated_at)}`} alt={`Portrait of ${profile.owner_name}`} />
          ) : (
            <span className="admin-profile-photo-placeholder">PL</span>
          )}
        </div>
        <div>
          <h2>Profile photograph</h2>
          <p>Upload a portrait when you are ready. Accepted formats: JPEG, PNG, or WebP.</p>
          <div className="admin-form-actions">
            <input ref={fileInput} className="admin-visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
            <button className="button secondary" type="button" onClick={() => fileInput.current?.click()}><Upload size={15} /> Upload photograph</button>
            {profile.photo_url && <button className="button secondary" type="button" onClick={() => void removePhoto()}><Trash2 size={15} /> Remove</button>}
          </div>
        </div>
      </div>
      <form className="admin-card admin-form-grid personal-profile-form" onSubmit={(event) => void save(event)}>
        <label className="admin-field"><span>Full name</span><input value={profile.owner_name} maxLength={120} required onChange={(event) => change("owner_name", event.target.value)} /></label>
        <label className="admin-field"><span>Brand name</span><input value={profile.brand_name} maxLength={120} required onChange={(event) => change("brand_name", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Tagline</span><input value={profile.tagline} maxLength={240} onChange={(event) => change("tagline", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Hero headline</span><input value={profile.hero_headline} maxLength={240} onChange={(event) => change("hero_headline", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Hero description</span><textarea rows={4} maxLength={3000} value={profile.hero_description} onChange={(event) => change("hero_description", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Biography</span><textarea rows={5} maxLength={10000} value={profile.biography} onChange={(event) => change("biography", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Professional experience</span><textarea rows={3} maxLength={500} placeholder="Add verified experience details; do not include unconfirmed claims." value={profile.experience} onChange={(event) => change("experience", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Design philosophy</span><textarea rows={3} maxLength={5000} placeholder="Add your own design philosophy." value={profile.philosophy} onChange={(event) => change("philosophy", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Skills and specializations</span><input value={skillsText} placeholder="Separate each skill with a comma" onChange={(event) => setSkillsText(event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Design approach</span><textarea rows={3} maxLength={5000} placeholder="Describe your working approach." value={profile.design_approach} onChange={(event) => change("design_approach", event.target.value)} /></label>
        <label className="admin-field"><span>Location</span><input value={profile.location} placeholder="[YOUR CITY]" maxLength={240} onChange={(event) => change("location", event.target.value)} /></label>
        <label className="admin-field"><span>Email</span><input type="email" value={profile.email} placeholder="[YOUR EMAIL ADDRESS]" maxLength={254} onChange={(event) => change("email", event.target.value)} /></label>
        <label className="admin-field"><span>Phone</span><input type="tel" value={profile.phone} placeholder="[YOUR PHONE NUMBER]" maxLength={40} onChange={(event) => change("phone", event.target.value)} /></label>
        <label className="admin-field"><span>WhatsApp</span><input type="tel" value={profile.whatsapp} placeholder="[YOUR WHATSAPP NUMBER]" maxLength={40} onChange={(event) => change("whatsapp", event.target.value)} /></label>
        <label className="admin-field"><span>Instagram URL</span><input type="url" value={profile.instagram_url} placeholder="https://instagram.com/…" maxLength={500} onChange={(event) => change("instagram_url", event.target.value)} /></label>
        <label className="admin-field"><span>LinkedIn URL</span><input type="url" value={profile.linkedin_url} placeholder="https://linkedin.com/in/…" maxLength={500} onChange={(event) => change("linkedin_url", event.target.value)} /></label>
        <div className="admin-field-full">
          <div className="admin-form-actions"><button className="button" type="submit" disabled={saving}><Save size={15} /> {saving ? "Saving…" : "Save profile"}</button></div>
          <FormMessage message={error} error />
          <FormMessage message={notice} />
        </div>
      </form>
    </section>
  );
}

export function PortfolioListPage() {
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      setProjects(await listPortfolioProjects());
      setError("");
    } catch (cause) {
      setError(errorText(cause, "Could not load portfolio projects."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const remove = async (project: PortfolioProject) => {
    if (!window.confirm(`Delete "${project.title}" and its uploaded images?`)) return;
    try {
      await deletePortfolioProject(project.id);
      await refresh();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the portfolio project."));
    }
  };

  return (
    <section className="admin-page">
      <PersonalHeading
        eyebrow="Public portfolio"
        title="My projects"
        action={<Link className="button" to="/admin/portfolio/new"><Plus size={16} /> Add project</Link>}
      />
      <p className="admin-page-intro">Only published projects appear on the public website. Add real project details and images before publishing.</p>
      {error && <FormMessage message={error} error />}
      {loading ? <p role="status">Loading portfolio…</p> : projects.length ? (
        <div className="admin-portfolio-grid">
          {projects.map((project) => (
            <article className="admin-card admin-portfolio-card" key={project.id}>
              <Link className="admin-portfolio-cover" to={`/admin/portfolio/${project.id}`}>
                {project.images[0] ? <img src={project.images[0].download_url} alt="" loading="lazy" /> : <span>Upload a project image</span>}
              </Link>
              <div className="admin-portfolio-card-copy">
                <span className={`status-badge status-${project.is_published ? "published" : "draft"}`}>{project.is_published ? "Published" : "Draft"}</span>
                <h2><Link to={`/admin/portfolio/${project.id}`}>{project.title}</Link></h2>
                <p>{project.category}{project.location ? ` · ${project.location}` : ""}</p>
                <div className="admin-form-actions">
                  <Link className="button secondary" to={`/admin/portfolio/${project.id}`}>Edit project <ArrowUpRight size={14} /></Link>
                  <button className="button secondary" type="button" onClick={() => void remove(project)}><Trash2 size={14} /> Delete</button>
                  {project.is_published && <Link className="admin-card-link" to={`/projects/${project.slug}`} target="_blank">View public page ↗</Link>}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-card admin-empty-state">
          <h2>No portfolio projects yet</h2>
          <p>Add your own project details and photographs. Nothing is published until you choose to publish it.</p>
          <Link className="button" to="/admin/portfolio/new"><Plus size={16} /> Add first project</Link>
        </div>
      )}
    </section>
  );
}

interface PortfolioFormState {
  title: string;
  category: string;
  location: string;
  design_style: string;
  completion_year: string;
  area: string;
  duration: string;
  description: string;
  design_concept: string;
  materials: string;
  is_featured: boolean;
  is_published: boolean;
  display_order: string;
}

const EMPTY_PROJECT_FORM: PortfolioFormState = {
  title: "",
  category: "",
  location: "",
  design_style: "",
  completion_year: "",
  area: "",
  duration: "",
  description: "",
  design_concept: "",
  materials: "",
  is_featured: false,
  is_published: false,
  display_order: "0",
};

function projectFormValues(project: PortfolioProject): PortfolioFormState {
  return {
    title: project.title,
    category: project.category,
    location: project.location,
    design_style: project.design_style,
    completion_year: project.completion_year?.toString() ?? "",
    area: project.area?.toString() ?? "",
    duration: project.duration,
    description: project.description,
    design_concept: project.design_concept,
    materials: project.materials,
    is_featured: project.is_featured,
    is_published: project.is_published,
    display_order: String(project.display_order),
  };
}

export function PortfolioFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<PortfolioProject | null>(null);
  const [form, setForm] = useState(EMPTY_PROJECT_FORM);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getPortfolioProject(id)
      .then((item) => {
        if (active) {
          setProject(item);
          setForm(projectFormValues(item));
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(errorText(cause, "Could not load this project."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  const change = <K extends keyof PortfolioFormState>(field: K, value: PortfolioFormState[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      ...form,
      completion_year: form.completion_year ? Number(form.completion_year) : null,
      area: form.area ? Number(form.area) : null,
      display_order: Number(form.display_order) || 0,
    };
    try {
      const saved = id ? await updatePortfolioProject(id, payload) : await createPortfolioProject(payload);
      setProject(saved);
      setForm(projectFormValues(saved));
      setNotice("Portfolio project saved.");
      if (!id) navigate(`/admin/portfolio/${saved.id}`, { replace: true });
    } catch (cause) {
      setError(errorText(cause, "Could not save this project."));
    } finally {
      setSaving(false);
    }
  };

  const addImages = async (files: FileList | null) => {
    if (!id || !files?.length) return;
    setError("");
    setNotice("");
    try {
      for (const file of Array.from(files)) await uploadPortfolioImage(id, file);
      const refreshed = await getPortfolioProject(id);
      setProject(refreshed);
      setNotice("Project images uploaded.");
    } catch (cause) {
      setError(errorText(cause, "Could not upload project images."));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const removeImage = async (imageId: string) => {
    if (!id || !window.confirm("Delete this project image?")) return;
    try {
      await deletePortfolioImage(id, imageId);
      setProject(await getPortfolioProject(id));
    } catch (cause) {
      setError(errorText(cause, "Could not delete this image."));
    }
  };

  const removeProject = async () => {
    if (!id || !window.confirm("Delete this project and all its images?")) return;
    try {
      await deletePortfolioProject(id);
      navigate("/admin/portfolio", { replace: true });
    } catch (cause) {
      setError(errorText(cause, "Could not delete this project."));
    }
  };

  if (loading) return <section className="admin-page"><p role="status">Loading project…</p></section>;

  return (
    <section className="admin-page">
      <PersonalHeading
        eyebrow="Public portfolio"
        title={id ? "Edit project" : "Add project"}
        action={<Link className="button secondary" to="/admin/portfolio"><ArrowLeft size={15} /> Back to portfolio</Link>}
      />
      <p className="admin-page-intro">Enter only verified project information. Projects remain private drafts until published.</p>
      <form className="admin-card admin-form-grid" onSubmit={(event) => void save(event)}>
        <label className="admin-field"><span>Project title</span><input required maxLength={160} value={form.title} onChange={(event) => change("title", event.target.value)} /></label>
        <label className="admin-field"><span>Category</span><input required maxLength={100} placeholder="Residential, kitchen, office…" value={form.category} onChange={(event) => change("category", event.target.value)} /></label>
        <label className="admin-field"><span>Location</span><input maxLength={240} value={form.location} onChange={(event) => change("location", event.target.value)} /></label>
        <label className="admin-field"><span>Design style</span><input maxLength={160} value={form.design_style} onChange={(event) => change("design_style", event.target.value)} /></label>
        <label className="admin-field"><span>Completion year</span><input type="number" min="1900" max="2100" value={form.completion_year} onChange={(event) => change("completion_year", event.target.value)} /></label>
        <label className="admin-field"><span>Area (sq ft)</span><input type="number" min="1" value={form.area} onChange={(event) => change("area", event.target.value)} /></label>
        <label className="admin-field"><span>Duration</span><input maxLength={120} value={form.duration} onChange={(event) => change("duration", event.target.value)} /></label>
        <label className="admin-field"><span>Display order</span><input type="number" min="0" value={form.display_order} onChange={(event) => change("display_order", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Project description</span><textarea rows={4} maxLength={10000} value={form.description} onChange={(event) => change("description", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Design concept</span><textarea rows={4} maxLength={10000} value={form.design_concept} onChange={(event) => change("design_concept", event.target.value)} /></label>
        <label className="admin-field admin-field-full"><span>Materials and finishes</span><textarea rows={3} maxLength={5000} value={form.materials} onChange={(event) => change("materials", event.target.value)} /></label>
        <label className="admin-check-field"><input type="checkbox" checked={form.is_featured} onChange={(event) => change("is_featured", event.target.checked)} /><span>Feature on homepage</span></label>
        <label className="admin-check-field"><input type="checkbox" checked={form.is_published} onChange={(event) => change("is_published", event.target.checked)} /><span>Publish on website</span></label>
        <div className="admin-field-full">
          <div className="admin-form-actions"><button className="button" type="submit" disabled={saving}><Save size={15} /> {saving ? "Saving…" : "Save project"}</button>{id && <button className="button secondary" type="button" onClick={() => void removeProject()}><Trash2 size={15} /> Delete project</button>}</div>
          <FormMessage message={error} error />
          <FormMessage message={notice} />
        </div>
      </form>
      {id && project && (
        <section className="admin-card admin-image-manager">
          <div className="admin-card-heading">
            <div><p className="eyebrow">Portfolio photography</p><h2>Project images</h2></div>
            <div>
              <input ref={fileInput} className="admin-visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => void addImages(event.target.files)} />
              <button className="button secondary" type="button" onClick={() => fileInput.current?.click()}><Upload size={15} /> Upload images</button>
            </div>
          </div>
          <p className="admin-page-intro">The first uploaded image is used as the project cover.</p>
          <div className="admin-portfolio-image-grid">
            {project.images.map((image, index) => (
              <article className="admin-portfolio-image" key={image.id}>
                <img src={image.download_url} alt={`${project.title} image ${index + 1}`} loading="lazy" />
                <div><span>{index === 0 ? "Cover image" : `Image ${index + 1}`}</span><button className="button secondary" type="button" onClick={() => void removeImage(image.id)} aria-label={`Delete ${image.file_name}`}><Trash2 size={14} /></button></div>
              </article>
            ))}
            {!project.images.length && <p className="admin-empty-copy">No project images uploaded yet.</p>}
          </div>
        </section>
      )}
    </section>
  );
}

function ServiceForm({
  service,
  onSaved,
  onDeleted,
}: {
  service?: StudioService;
  onSaved: (item: StudioService) => void;
  onDeleted: (id: string) => void;
}) {
  const [title, setTitle] = useState(service?.title ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [points, setPoints] = useState(service?.points.join("\n") ?? "");
  const [imageUrl, setImageUrl] = useState(service?.image_url ?? "");
  const [order, setOrder] = useState(String(service?.display_order ?? 0));
  const [active, setActive] = useState(service?.is_active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const input = {
      title,
      description,
      points: points.split("\n").map((point) => point.trim()).filter(Boolean),
      image_url: imageUrl,
      display_order: Number(order) || 0,
      is_active: active,
    };
    try {
      const saved = service
        ? await updateStudioService(service.id, input)
        : await createStudioService(input);
      onSaved(saved);
      setNotice(service ? "Service updated." : "Service added.");
      if (!service) {
        setTitle("");
        setDescription("");
        setPoints("");
        setImageUrl("");
        setOrder("0");
      }
    } catch (cause) {
      setError(errorText(cause, "Could not save this service."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!service || !window.confirm(`Delete "${service.title}" from services?`)) return;
    try {
      await deleteStudioService(service.id);
      onDeleted(service.id);
    } catch (cause) {
      setError(errorText(cause, "Could not delete this service."));
    }
  };

  return (
    <form className="admin-card admin-form-grid admin-service-form" onSubmit={(event) => void save(event)}>
      <label className="admin-field"><span>Service title</span><input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label className="admin-field"><span>Display order</span><input type="number" min="0" max="10000" value={order} onChange={(event) => setOrder(event.target.value)} /></label>
      <label className="admin-field admin-field-full"><span>Description</span><textarea rows={3} maxLength={5000} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <label className="admin-field admin-field-full"><span>Service details (one per line)</span><textarea rows={3} value={points} onChange={(event) => setPoints(event.target.value)} /></label>
      <label className="admin-field admin-field-full"><span>Image URL (optional, HTTPS)</span><input type="url" placeholder="https://…" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} /></label>
      <label className="admin-check-field"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /><span>Visible on public website</span></label>
      <div className="admin-field-full">
        <div className="admin-form-actions"><button className="button" type="submit" disabled={saving}><Save size={15} /> {saving ? "Saving…" : service ? "Save service" : "Add service"}</button>{service && <button className="button secondary" type="button" onClick={() => void remove()}><Trash2 size={15} /> Delete</button>}</div>
        <FormMessage message={error} error />
        <FormMessage message={notice} />
      </div>
    </form>
  );
}

export function ServicesAdminPage() {
  const [services, setServices] = useState<StudioService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listStudioServices()
      .then((items) => { if (active) setServices(items); })
      .catch((cause: unknown) => { if (active) setError(errorText(cause, "Could not load services.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const update = (item: StudioService) =>
    setServices((current) => current.some((existing) => existing.id === item.id)
      ? current.map((existing) => existing.id === item.id ? item : existing)
      : [...current, item].sort((a, b) => a.display_order - b.display_order));
  const remove = (id: string) => setServices((current) => current.filter((item) => item.id !== id));

  return (
    <section className="admin-page">
      <PersonalHeading eyebrow="Public website" title="My services" />
      <p className="admin-page-intro">Edit the services visitors can select in the enquiry form. Hidden services remain saved in the admin area.</p>
      {error && <FormMessage message={error} error />}
      {loading ? <p role="status">Loading services…</p> : (
        <>
          <div className="admin-service-list">
            {services.map((service) => <ServiceForm key={service.id} service={service} onSaved={update} onDeleted={remove} />)}
          </div>
          <div className="admin-card-heading admin-service-add-heading"><div><p className="eyebrow">Add another offering</p><h2>New service</h2></div></div>
          <ServiceForm onSaved={update} onDeleted={remove} />
        </>
      )}
    </section>
  );
}
