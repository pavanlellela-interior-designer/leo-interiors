import { ArrowLeft, ArrowUpRight, ImagePlus, Plus, Trash2, Upload } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createDesigner,
  deleteDesigner,
  deleteDesignerPhoto,
  deleteDesignerPortfolioImage,
  getDesigner,
  getDesignerStats,
  listDesigners,
  updateDesigner,
  uploadDesignerPhoto,
  uploadDesignerPortfolioImage,
} from "./api";
import type { Designer, DesignerInput, DesignerPortfolioImage, DesignerStats } from "../designers/types";

const EMPTY_INPUT: DesignerInput = {
  name: "",
  designation: "",
  experience_years: 0,
  specialization: "",
  bio: "",
  philosophy: "",
  email: null,
  phone: null,
  instagram_url: "",
  linkedin_url: "",
  is_active: true,
  is_public: true,
};

function messageFor(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

function DesignerAvatar({ designer, large = false }: { designer: Designer; large?: boolean }) {
  return (
    <span className={`admin-designer-avatar${large ? " is-large" : ""}`}>
      {designer.profile_photo_url ? (
        <img src={designer.profile_photo_url} alt="" />
      ) : (
        <span aria-hidden="true">{designer.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}</span>
      )}
    </span>
  );
}

export function DesignerListPage() {
  const [designers, setDesigners] = useState<Designer[]>([]);
  const [stats, setStats] = useState<DesignerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = async () => {
    setError("");
    try {
      const [items, totals] = await Promise.all([listDesigners(), getDesignerStats()]);
      setDesigners(items);
      setStats(totals);
    } catch (cause) {
      setError(messageFor(cause, "Could not load designer records."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, []);

  const remove = async (designer: Designer) => {
    if (!window.confirm(`Delete ${designer.name}'s profile? Assigned designers must first be removed from projects.`)) return;
    try {
      await deleteDesigner(designer.id);
      await refresh();
    } catch (cause) {
      setError(messageFor(cause, "Could not delete designer."));
    }
  };

  const metrics = stats ? [
    ["Total designers", stats.total_designers],
    ["Active designers", stats.active_designers],
    ["Projects assigned", stats.assigned_projects],
    ["Completed projects", stats.completed_projects],
    ["Current workload", stats.current_workload],
  ] : [];

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div><p className="eyebrow">Studio team</p><h1>Designers</h1></div>
        <Link className="button" to="/admin/designers/new"><Plus size={16} /> Add designer</Link>
      </div>
      {stats && <div className="admin-metric-grid designer-metric-grid">{metrics.map(([label, value], index) => (
        <article className={`admin-stat-card${index === 0 ? " stat-highlight" : ""}`} key={label}>
          <span className="admin-stat-label">{label}</span><strong>{value}</strong>
          <small>{label === "Current workload" ? "Active project assignments" : "Across the design team"}</small>
        </article>
      ))}</div>}
      {error && <p className="form-status" data-state="error" role="alert">{error}</p>}
      {loading ? <div className="admin-message"><h2>Designers</h2><p>Loading studio profiles…</p></div> : designers.length ? (
        <div className="admin-designer-grid">
          {designers.map((designer) => (
            <article className="admin-card admin-designer-card" key={designer.id}>
              <DesignerAvatar designer={designer} large />
              <div className="admin-designer-card-heading">
                <div><h2>{designer.name}</h2><p>{designer.designation}</p></div>
                <span className={`admin-visibility-dot${designer.is_active ? " is-active" : ""}`} title={designer.is_active ? "Active" : "Inactive"} />
              </div>
              <p className="admin-designer-specialty">{designer.experience_years} years · {designer.specialization || "No specialization added"}</p>
              <div className="admin-designer-card-meta">
                <span>{designer.projects_count} assigned</span>
                <span>{designer.active_projects_count} in progress</span>
                <span>{designer.is_public ? "Public profile" : "Private profile"}</span>
              </div>
              <div className="admin-designer-card-actions">
                <Link className="button secondary" to={`/admin/designers/${designer.id}`}>Edit profile <ArrowUpRight size={14} /></Link>
                <button className="admin-icon-delete" type="button" aria-label={`Delete ${designer.name}`} onClick={() => void remove(designer)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="admin-message"><h2>No designer profiles yet</h2><p>Add your first designer to publish a profile on the About page.</p></div>}
    </section>
  );
}

export function DesignerFormPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const [values, setValues] = useState<DesignerInput>(EMPTY_INPUT);
  const [designer, setDesigner] = useState<Designer | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (!editing) {
      setDesigner(null);
      setValues(EMPTY_INPUT);
      return;
    }
    let active = true;
    setDesigner(null);
    getDesigner(id)
      .then((item) => {
        if (!active) return;
        setDesigner(item);
        setValues({
          name: item.name,
          designation: item.designation,
          experience_years: item.experience_years,
          specialization: item.specialization,
          bio: item.bio,
          philosophy: item.philosophy,
          email: item.email,
          phone: item.phone,
          instagram_url: item.instagram_url,
          linkedin_url: item.linkedin_url,
          is_active: item.is_active,
          is_public: item.is_public,
        });
      })
      .catch((cause: unknown) => { if (active) setError(messageFor(cause, "Could not load designer profile.")); });
    return () => { active = false; };
  }, [editing, id]);

  const change = <K extends keyof DesignerInput>(field: K, value: DesignerInput[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = editing ? await updateDesigner(id, values) : await createDesigner(values);
      setDesigner(saved);
      if (!editing) navigate(`/admin/designers/${saved.id}`);
    } catch (cause) {
      setError(messageFor(cause, "Could not save designer profile."));
    } finally {
      setSaving(false);
    }
  };

  const uploadPhoto = async (file?: File) => {
    if (!file || !editing) return;
    setError("");
    try {
      setDesigner(await uploadDesignerPhoto(id, file));
    } catch (cause) {
      setError(messageFor(cause, "Could not upload the profile photograph."));
    }
  };

  const removePhoto = async () => {
    if (!designer?.profile_photo_url || !window.confirm("Remove this profile photograph?")) return;
    try {
      await deleteDesignerPhoto(id);
      setDesigner({ ...designer, profile_photo_url: null });
    } catch (cause) {
      setError(messageFor(cause, "Could not remove the profile photograph."));
    }
  };

  const uploadPortfolio = async (file?: File) => {
    if (!file || !editing) return;
    setError("");
    try {
      const image = await uploadDesignerPortfolioImage(id, file);
      setDesigner((current) => current ? { ...current, portfolio_images: [image, ...current.portfolio_images] } : current);
    } catch (cause) {
      setError(messageFor(cause, "Could not upload portfolio image."));
    }
  };

  const removePortfolioImage = async (image: DesignerPortfolioImage) => {
    if (!window.confirm(`Delete ${image.file_name}?`)) return;
    try {
      await deleteDesignerPortfolioImage(id, image.id);
      setDesigner((current) => current
        ? { ...current, portfolio_images: current.portfolio_images.filter((item) => item.id !== image.id) }
        : current);
    } catch (cause) {
      setError(messageFor(cause, "Could not delete portfolio image."));
    }
  };

  const remove = async () => {
    if (!designer || !window.confirm(`Delete ${designer.name}'s profile? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await deleteDesigner(designer.id);
      navigate("/admin/designers");
    } catch (cause) {
      setError(messageFor(cause, "Could not delete designer."));
      setSaving(false);
    }
  };

  return (
    <section className="admin-page">
      <Link className="admin-back-link" to="/admin/designers"><ArrowLeft size={14} /> All designers</Link>
      <div className="admin-page-heading">
        <div><p className="eyebrow">Studio team</p><h1>{editing ? values.name || "Edit designer" : "Add a designer"}</h1></div>
      </div>
      <form className="admin-card admin-editor" onSubmit={(event) => void save(event)}>
        <div className="admin-form-grid">
          <label className="admin-field"><span>Full name</span><input value={values.name} onChange={(event) => change("name", event.target.value)} maxLength={120} required /></label>
          <label className="admin-field"><span>Professional designation</span><input value={values.designation} onChange={(event) => change("designation", event.target.value)} maxLength={120} placeholder="Senior Interior Designer" required /></label>
          <label className="admin-field"><span>Years of experience</span><input type="number" min="0" max="70" value={values.experience_years} onChange={(event) => change("experience_years", Number(event.target.value))} required /></label>
          <label className="admin-field"><span>Specialization</span><input value={values.specialization} onChange={(event) => change("specialization", event.target.value)} maxLength={300} placeholder="Residential, material direction" /></label>
          <label className="admin-field"><span>Email address <small>(admin only)</small></span><input type="email" value={values.email ?? ""} onChange={(event) => change("email", event.target.value || null)} maxLength={254} /></label>
          <label className="admin-field"><span>Contact number <small>(admin only)</small></span><input type="tel" value={values.phone ?? ""} onChange={(event) => change("phone", event.target.value || null)} maxLength={40} /></label>
          <label className="admin-field"><span>Instagram URL</span><input type="url" value={values.instagram_url} onChange={(event) => change("instagram_url", event.target.value)} maxLength={500} placeholder="https://instagram.com/…" /></label>
          <label className="admin-field"><span>LinkedIn URL</span><input type="url" value={values.linkedin_url} onChange={(event) => change("linkedin_url", event.target.value)} maxLength={500} placeholder="https://linkedin.com/in/…" /></label>
          <label className="admin-field admin-field-full"><span>Professional biography</span><textarea rows={5} value={values.bio} onChange={(event) => change("bio", event.target.value)} maxLength={5000} /></label>
          <label className="admin-field admin-field-full"><span>Design philosophy</span><textarea rows={4} value={values.philosophy} onChange={(event) => change("philosophy", event.target.value)} maxLength={3000} /></label>
        </div>
        <div className="admin-designer-toggles">
          <label><input type="checkbox" checked={values.is_active} onChange={(event) => change("is_active", event.target.checked)} /> Active designer</label>
          <label><input type="checkbox" checked={values.is_public} onChange={(event) => change("is_public", event.target.checked)} /> Show profile publicly</label>
        </div>
        {designer && <p className="admin-help-copy">Assigned to {designer.projects_count} project{designer.projects_count === 1 ? "" : "s"} · {designer.active_projects_count} currently in progress.</p>}
        {error && <p className="form-status" data-state="error" role="alert">{error}</p>}
        <div className="admin-form-actions">
          <Link className="button secondary" to="/admin/designers">Cancel</Link>
          <button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save profile" : "Create profile"}</button>
          {editing && <button className="button danger-button" type="button" onClick={() => void remove()} disabled={saving}><Trash2 size={15} /> Delete designer</button>}
        </div>
      </form>

      {editing && (
        <section className="admin-card admin-image-manager">
          <div className="admin-card-heading"><div><p className="eyebrow">Profile image</p><h2>Designer portrait</h2></div>
            <label className="button secondary"><Upload size={15} /> {designer?.profile_photo_url ? "Replace portrait" : "Upload portrait"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void uploadPhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
          </div>
          <p className="admin-help-copy">JPEG, PNG or WebP · max 10 MB · stored outside the public file directory.</p>
          {designer?.profile_photo_url && <div className="admin-designer-photo-preview"><img src={designer.profile_photo_url} alt={`Portrait of ${designer.name}`} /><button className="button secondary" type="button" onClick={() => void removePhoto()}>Remove portrait</button></div>}
        </section>
      )}

      {editing && (
        <section className="admin-card admin-image-manager">
          <div className="admin-card-heading"><div><p className="eyebrow">Selected work</p><h2>Portfolio images</h2></div>
            <label className="button secondary"><ImagePlus size={15} /> Add image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void uploadPortfolio(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
          </div>
          <p className="admin-help-copy">Portfolio images are displayed on this designer’s public profile.</p>
          <div className="admin-image-grid">{designer?.portfolio_images.map((image) => (
            <figure key={image.id}><img src={image.download_url} alt={`${designer.name} portfolio — ${image.file_name}`} /><figcaption><span>{image.file_name}</span><button type="button" aria-label={`Delete ${image.file_name}`} onClick={() => void removePortfolioImage(image)}><Trash2 size={14} /></button></figcaption></figure>
          ))}{designer && !designer.portfolio_images.length && <p className="admin-empty-copy">No portfolio images uploaded yet.</p>}</div>
        </section>
      )}
    </section>
  );
}
