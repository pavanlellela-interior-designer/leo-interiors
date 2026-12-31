import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleAlert,
  Download,
  FileImage,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  UserRoundPlus,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  addClientNote,
  addEnquiryNote,
  convertEnquiry,
  createAdminUser,
  createClient,
  createFollowUp,
  createProject,
  createTeamMember,
  deleteClient,
  deleteClientFile,
  deleteEnquiry,
  deleteFollowUp,
  deleteProject,
  deleteProjectImage,
  downloadCsv,
  getClient,
  getClientNotes,
  getDashboard,
  getEnquiry,
  getReportSummary,
  listAdminUsers,
  listClientFiles,
  listClients,
  listEnquiries,
  listFollowUps,
  listProjectImages,
  listProjects,
  listEnquiryNotes,
  listTeam,
  updateAdminUser,
  updateClient,
  updateEnquiry,
  updateFollowUp,
  updateProject,
  updateTeamMember,
  uploadClientFile,
  uploadProjectImage,
} from "./api";
import {
  CLIENT_STATUSES,
  ENQUIRY_STATUSES,
  PROJECT_STATUSES,
  type AdminUser,
  type Client,
  type ClientFile,
  type ClientNote,
  type ClientStatus,
  type DashboardData,
  type Enquiry,
  type FollowUp,
  type Project,
  type ProjectImage,
  type ProjectStatus,
  type TeamMember,
} from "./types";
import { useAdminAuth } from "./Auth";

function PageMessage({
  title,
  children,
  tone = "info",
}: {
  title: string;
  children: ReactNode;
  tone?: "info" | "error";
}) {
  return (
    <div className={`admin-message${tone === "error" ? " admin-error" : ""}`} role={tone === "error" ? "alert" : undefined}>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="admin-page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div>
      {children}
    </div>
  );
}

function StatusBadge({ value }: { value: string }) {
  const className = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return <span className={`status-badge status-${className}`}>{value}</span>;
}

function ActionError({ message }: { message: string }) {
  return message ? <p className="form-status" data-state="error" role="alert">{message}</p> : null;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric",
  });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function money(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(value);
}

function projectStatusTone(status: ProjectStatus) {
  return status;
}

function getError(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

export function DashboardPage() {
  const { user } = useAdminAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    setError("");
    try {
      setData(await getDashboard());
    } catch (cause) {
      setError(getError(cause, "Could not load studio overview."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, []);

  if (loading) return <PageMessage title="Personal portfolio overview">Loading dashboard data…</PageMessage>;
  if (error) return <PageMessage title="Dashboard unavailable" tone="error">{error}</PageMessage>;
  if (!data) return <PageMessage title="Dashboard unavailable" tone="error">No dashboard data was returned.</PageMessage>;

  const metrics = [
    { label: "Total clients", value: data.total_clients, detail: "All recorded relationships" },
    { label: "New enquiries", value: data.new_enquiries, detail: "Awaiting first response" },
    { label: "Pending enquiries", value: data.pending_enquiries, detail: "Not converted or rejected" },
    { label: "Contacted clients", value: data.contacted_clients, detail: "Enquiries in contact" },
    { label: "Active projects", value: data.active_projects, detail: "Currently in progress" },
    { label: "Completed projects", value: data.completed_projects, detail: "Marked complete" },
    { label: "Estimated project value", value: money(data.total_estimated_project_value), detail: "Across linked projects" },
    { label: "Portfolio projects", value: data.portfolio_projects, detail: "Draft and published projects" },
    { label: "Published projects", value: data.published_portfolio_projects, detail: "Visible on the website" },
  ];
  const barTotal = Math.max(1, data.new_enquiries, data.pending_enquiries, data.contacted_clients);

  return (
    <section className="admin-page">
      <PageHeading eyebrow="LEO Interior Designer" title="Dashboard">
        <div className="heading-actions">
          {(user?.permissions.includes("*") || user?.permissions.includes("portfolio.read")) && <Link className="button secondary" to="/admin/portfolio">Manage portfolio <ArrowUpRight size={15} /></Link>}
          {(user?.permissions.includes("*") || user?.permissions.includes("profile.read")) && <Link className="button secondary" to="/admin/profile">My profile <ArrowUpRight size={15} /></Link>}
          <Link className="button" to="/admin/clients/new"><Plus size={16} /> Add client</Link>
        </div>
      </PageHeading>
      <div className="admin-metric-grid">
        {metrics.map((metric, index) => (
          <article className={`admin-stat-card${index === 0 ? " stat-highlight" : ""}`} key={metric.label}>
            <span className="admin-stat-label">{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.detail}</small>
          </article>
        ))}
      </div>
      <div className="admin-dashboard-grid">
        <section className="admin-card admin-chart-card">
          <div className="admin-card-heading"><div><p className="eyebrow">Pipeline</p><h2>Enquiry overview</h2></div><Link to="/admin/enquiries">Review all <ArrowUpRight size={15} /></Link></div>
          <div className="admin-bars" aria-label="Enquiry counts">
            {[["New enquiries", data.new_enquiries], ["Pending enquiries", data.pending_enquiries], ["Contacted", data.contacted_clients]].map(([label, count]) => (
              <div className="admin-bar-row" key={label}>
                <span>{label}</span><div className="admin-bar-track"><span style={{ width: `${Math.max(3, (Number(count) / barTotal) * 100)}%` }} /></div><strong>{count}</strong>
              </div>
            ))}
          </div>
          <div className="admin-project-value"><span>Estimated project value</span><strong>{money(data.total_estimated_project_value)}</strong></div>
        </section>
        <section className="admin-card admin-upcoming-card">
          <div className="admin-card-heading"><div><p className="eyebrow">Stay in touch</p><h2>Upcoming follow-ups</h2></div><Link to="/admin/follow-ups">View calendar <ArrowUpRight size={15} /></Link></div>
          {data.upcoming_follow_ups.length ? (
            <div className="admin-upcoming-list">{data.upcoming_follow_ups.slice(0, 4).map((item) => (
              <Link to={`/admin/clients/${item.client_id}`} className="admin-upcoming-item" key={item.id}>
                <span className="admin-date-tile">{new Date(item.scheduled_at).toLocaleDateString(undefined, { day: "2-digit", month: "short" })}</span>
                <span><strong>{item.client_name}</strong><small>{item.note || "Client follow-up"}</small></span><ArrowUpRight size={15} />
              </Link>
            ))}</div>
          ) : <p className="admin-empty-copy">No upcoming follow-ups are scheduled.</p>}
        </section>
      </div>
      <div className="admin-dashboard-grid">
        <section className="admin-card">
          <div className="admin-card-heading"><div><p className="eyebrow">Inbox</p><h2>Recent enquiries</h2></div><Link to="/admin/enquiries">Open inbox <ArrowUpRight size={15} /></Link></div>
          {data.recent_enquiries.length ? <div className="admin-activity-list">{data.recent_enquiries.map((item) => (
            <Link to={`/admin/enquiries/${item.id}`} className="admin-activity-row" key={item.id}>
              <span className="admin-activity-avatar">{item.client.name.slice(0, 1).toUpperCase()}</span>
              <span className="admin-activity-main"><strong>{item.client.name}</strong><small>{item.client.space_type} · {formatDate(item.created_at)}</small></span>
              <StatusBadge value={item.status} />
            </Link>
          ))}</div> : <p className="admin-empty-copy">New website enquiries will appear here.</p>}
        </section>
        <section className="admin-card">
          <div className="admin-card-heading"><div><p className="eyebrow">Delivery</p><h2>Latest project updates</h2></div><Link to="/admin/projects">Manage projects <ArrowUpRight size={15} /></Link></div>
          {data.latest_projects.length ? <div className="admin-activity-list">{data.latest_projects.map((item) => (
            <Link to={`/admin/projects/${item.id}`} className="admin-project-row" key={item.id}>
              <span className="admin-activity-avatar project-avatar"><CalendarDays size={17} /></span>
              <span className="admin-activity-main"><strong>{item.name}</strong><small>{item.client_name} · Updated {formatDate(item.updated_at)}</small><span className="admin-progress-track"><span style={{ width: `${item.progress}%` }} /></span></span>
              <StatusBadge value={item.status} />
            </Link>
          ))}</div> : <p className="admin-empty-copy">Create a project to begin tracking delivery.</p>}
        </section>
      </div>
      <section className="admin-card">
        <div className="admin-card-heading"><div><p className="eyebrow">Recently added</p><h2>New client records</h2></div><Link to="/admin/clients">View clients <ArrowUpRight size={15} /></Link></div>
        <ClientTable clients={data.recently_added_clients} compact />
      </section>
    </section>
  );
}

function ClientTable({ clients, compact = false }: { clients: Client[]; compact?: boolean }) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Client</th><th>Project</th><th>Contact</th><th>Status</th><th>Added</th></tr></thead>
        <tbody>
          {clients.map((client) => (
            <tr key={client.id}>
              <td><Link className="admin-table-client" to={`/admin/clients/${client.id}`}><span className="admin-table-avatar">{client.name.slice(0, 1).toUpperCase()}</span><span><strong>{client.name}</strong><small>{client.source === "website" ? "Website enquiry" : "Manual record"}</small></span></Link></td>
              <td>{client.space_type}</td>
              <td>{client.email || client.phone || "—"}</td>
              <td><StatusBadge value={client.status} /></td>
              <td>{formatDate(client.created_at)}</td>
            </tr>
          ))}
          {!clients.length && <tr><td colSpan={5} className="admin-table-empty">{compact ? "No clients have been added yet." : "No matching client records."}</td></tr>}
        </tbody>
      </table>
      <div className="admin-client-mobile-list">
        {clients.map((client) => (
          <article className="admin-client-mobile-card" key={client.id}>
            <div className="admin-client-mobile-head"><Link to={`/admin/clients/${client.id}`}>{client.name}</Link><StatusBadge value={client.status} /></div>
            <p>{client.space_type} · {client.source === "website" ? "Website enquiry" : "Manual record"}</p>
            <div className="admin-client-mobile-meta"><span>{client.email || client.phone || "No contact"}</span><span>Added {formatDate(client.created_at)}</span></div>
          </article>
        ))}
        {!clients.length && <p className="admin-table-empty">{compact ? "No clients have been added yet." : "No matching client records."}</p>}
      </div>
    </div>
  );
}

export function ClientListPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<Client[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pageSize = 10;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      listClients({ search, status, sort, offset: page * pageSize, limit: pageSize })
        .then((result) => {
          if (active) {
            setItems(result.items);
            setTotal(result.total);
            setError("");
          }
        })
        .catch((cause: unknown) => {
          if (active) setError(getError(cause, "Could not load clients."));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, search ? 180 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, pageSize, search, sort, status]);

  useEffect(() => setPage(0), [search, sort, status]);

  const exportCsv = async () => {
    try {
      await downloadCsv("/admin/clients/export.csv", `leo-clients-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (cause) {
      setError(getError(cause, "Could not export client data."));
    }
  };
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="admin-page">
      <PageHeading eyebrow="Relationships and pipeline" title="Clients">
        <div className="heading-actions"><button className="button secondary" type="button" onClick={() => void exportCsv()}><Download size={16} /> Export CSV</button><Link className="button" to="/admin/clients/new"><Plus size={16} /> Add client</Link></div>
      </PageHeading>
      <div className="admin-filter-bar">
        <label className="admin-search"><Search size={17} aria-hidden="true" /><input aria-label="Search clients" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or phone" /></label>
        <label><span>Status</span><select aria-label="Filter clients by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{CLIENT_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span>Registration date</span><select aria-label="Sort clients by registration date" value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
      </div>
      {error && <ActionError message={error} />}
      <section className="admin-card admin-list-card">
        {loading ? <PageMessage title="Loading client records">Retrieving matching records…</PageMessage> : <ClientTable clients={items} />}
      </section>
      <div className="admin-pagination"><span>{total} client{total === 1 ? "" : "s"} · Page {page + 1} of {pages}</span><div><button className="button secondary" type="button" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))}><ArrowUp size={15} /> Previous</button><button className="button secondary" type="button" disabled={page + 1 >= pages || loading} onClick={() => setPage((value) => value + 1)}>Next <ArrowDown size={15} /></button></div></div>
    </section>
  );
}

const EMPTY_CLIENT_FORM = {
  name: "", email: "", phone: "", whatsapp: "", space_type: "Residential Interior Design",
  property_location: "", property_type: "", budget_estimate: "", preferred_style: "",
  message: "", status: "Lead" as ClientStatus, assigned_staff_id: "",
};

function ClientFields({
  values,
  onChange,
  team,
}: {
  values: typeof EMPTY_CLIENT_FORM;
  onChange: (field: keyof typeof EMPTY_CLIENT_FORM, value: string) => void;
  team: TeamMember[];
}) {
  const field = (name: keyof typeof EMPTY_CLIENT_FORM, label: string, type = "text", required = false) => (
    <label className="admin-field" key={name}><span>{label}</span><input type={type} value={values[name]} onChange={(event) => onChange(name, event.target.value)} required={required} maxLength={name === "message" ? 5000 : 300} /></label>
  );
  return (
    <div className="admin-form-grid">
      {field("name", "Full name", "text", true)}
      {field("email", "Email address", "email")}
      {field("phone", "Phone number", "tel")}
      {field("whatsapp", "WhatsApp number", "tel")}
      {field("space_type", "Project type", "text", true)}
      {field("property_type", "Property type")}
      {field("property_location", "Property location")}
      {field("budget_estimate", "Approximate project budget")}
      {field("preferred_style", "Preferred design style")}
      <label className="admin-field"><span>Client status</span><select value={values.status} onChange={(event) => onChange("status", event.target.value)}>{CLIENT_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
      <label className="admin-field"><span>Assigned staff member</span><select value={values.assigned_staff_id} onChange={(event) => onChange("assigned_staff_id", event.target.value)}><option value="">Unassigned</option>{team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
      <label className="admin-field admin-field-full"><span>Project description</span><textarea rows={5} value={values.message} onChange={(event) => onChange("message", event.target.value)} maxLength={5000} /></label>
    </div>
  );
}

export function ClientFormPage() {
  const [values, setValues] = useState(EMPTY_CLIENT_FORM);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    listTeam()
      .then(setTeam)
      .catch((cause: unknown) => setError(getError(cause, "Could not load staff assignments.")));
  }, []);
  const onChange = (field: keyof typeof EMPTY_CLIENT_FORM, value: string) => setValues((current) => ({ ...current, [field]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!values.email.trim() && !values.phone.trim()) {
      setError("Enter an email address or phone number so the client can be contacted.");
      return;
    }
    setSaving(true);
    try {
      const client = await createClient({
        ...values,
        email: values.email.trim() || null,
        phone: values.phone.trim() || null,
        whatsapp: values.whatsapp.trim() || null,
        budget_estimate: values.budget_estimate.trim() || null,
        assigned_staff_id: values.assigned_staff_id || null,
      });
      navigate(`/admin/clients/${client.id}`);
    } catch (cause) {
      setError(getError(cause, "Could not create client."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-page">
      <Link className="admin-back-link" to="/admin/clients">← All clients</Link>
      <PageHeading eyebrow="Studio relationships" title="Add a client" />
      <form className="admin-card admin-editor" onSubmit={submit}>
        <ClientFields values={values} onChange={onChange} team={team} />
        <ActionError message={error} />
        <div className="admin-form-actions"><Link className="button secondary" to="/admin/clients">Cancel</Link><button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : "Create client"}</button></div>
      </form>
    </section>
  );
}

export function ClientDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState<Client | null>(null);
  const [notes, setNotes] = useState<ClientNote[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [files, setFiles] = useState<ClientFile[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState(EMPTY_CLIENT_FORM);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const [record, noteRows, enquiryRows, projectRows, followRows, fileRows, teamRows] = await Promise.all([
        getClient(id), getClientNotes(id), listEnquiries(), listProjects({ client_id: id }),
        listFollowUps(true), listClientFiles(id), listTeam(),
      ]);
      setClient(record);
      setNotes(noteRows);
      setEnquiries(enquiryRows.filter((item) => item.client_id === id));
      setProjects(projectRows);
      setFollowUps(followRows.filter((item) => item.client_id === id));
      setFiles(fileRows);
      setTeam(teamRows);
      setValues({
        name: record.name,
        email: record.email ?? "",
        phone: record.phone ?? "",
        whatsapp: record.whatsapp ?? "",
        space_type: record.space_type,
        property_location: record.property_location,
        property_type: record.property_type,
        budget_estimate: record.budget_estimate ?? "",
        preferred_style: record.preferred_style,
        message: record.message,
        status: record.status,
        assigned_staff_id: record.assigned_staff_id ?? "",
      });
    } catch (cause) {
      setError(getError(cause, "Could not load client details."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, [id]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await updateClient(id, {
        ...values,
        email: values.email.trim() || null,
        phone: values.phone.trim() || null,
        whatsapp: values.whatsapp.trim() || null,
        budget_estimate: values.budget_estimate.trim() || null,
        assigned_staff_id: values.assigned_staff_id || null,
      });
      setClient(updated);
      setError("");
    } catch (cause) {
      setError(getError(cause, "Could not save client changes."));
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!client || !window.confirm(`Permanently delete ${client.name}, their enquiries, projects, notes and files?`)) return;
    setSaving(true);
    try {
      await deleteClient(client.id);
      navigate("/admin/clients");
    } catch (cause) {
      setError(getError(cause, "Could not delete client."));
      setSaving(false);
    }
  };
  const addNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const savedNote = await addClientNote(id, note.trim());
      setNotes((rows) => [savedNote, ...rows]);
      setNote("");
    } catch (cause) {
      setError(getError(cause, "Could not add note."));
    } finally {
      setSaving(false);
    }
  };
  const upload = async (file?: File) => {
    if (!file) return;
    setError("");
    try {
      const uploaded = await uploadClientFile(id, file);
      setFiles((rows) => [uploaded, ...rows]);
    } catch (cause) {
      setError(getError(cause, "Could not upload file."));
    }
  };
  const removeFile = async (file: ClientFile) => {
    if (!window.confirm(`Delete ${file.file_name}?`)) return;
    try {
      await deleteClientFile(file.id);
      setFiles((rows) => rows.filter((item) => item.id !== file.id));
    } catch (cause) {
      setError(getError(cause, "Could not delete file."));
    }
  };
  const onChange = (field: keyof typeof EMPTY_CLIENT_FORM, value: string) => setValues((current) => ({ ...current, [field]: value }));

  if (loading) return <PageMessage title="Client profile">Loading record and activity…</PageMessage>;
  if (!client) return <><PageMessage title="Client unavailable" tone="error">{error || "This client record was not found."}</PageMessage><Link to="/admin/clients">Back to clients</Link></>;
  const phone = client.phone?.replace(/[^\d+]/g, "") ?? "";
  const whatsapp = (client.whatsapp || client.phone || "").replace(/\D/g, "");

  return (
    <section className="admin-page">
      <Link className="admin-back-link" to="/admin/clients">← All clients</Link>
      <PageHeading eyebrow={client.source === "website" ? "Website enquiry profile" : "Client profile"} title={client.name}><StatusBadge value={client.status} /></PageHeading>
      <div className="admin-detail-actions">
        {phone && <a className="button secondary" href={`tel:${phone}`}>Call client</a>}
        {client.email && <a className="button secondary" href={`mailto:${client.email}`}>Send email</a>}
        {whatsapp.length >= 10 && <a className="button secondary" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        <Link className="button secondary" to={`/admin/projects/new?client_id=${client.id}`}><Plus size={15} /> Create project</Link>
        <Link className="button secondary" to={`/admin/follow-ups/new?client_id=${client.id}`}><CalendarDays size={15} /> Add follow-up</Link>
      </div>
      <div className="admin-profile-meta"><span>Client ID <strong>{client.id}</strong></span><span>Enquiry date <strong>{formatDate(client.created_at)}</strong></span><span>Last updated <strong>{formatDate(client.updated_at)}</strong></span></div>
      <div className="admin-detail-grid">
        <div className="admin-detail-primary">
          <section className="admin-card admin-editor">
            <div className="admin-card-heading"><div><p className="eyebrow">Client record</p><h2>Project requirements</h2></div><span className="admin-source-chip">{client.source === "website" ? "Website" : "Added manually"}</span></div>
            <form onSubmit={save}>
              <ClientFields values={values} onChange={onChange} team={team} />
              <ActionError message={error} />
              <div className="admin-form-actions"><button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button><button className="button danger-button" type="button" onClick={() => void remove()} disabled={saving}><Trash2 size={15} /> Delete client</button></div>
            </form>
          </section>
          <section className="admin-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Enquiry history</p><h2>Incoming enquiries</h2></div></div>
            {enquiries.length ? <div className="admin-activity-list">{enquiries.map((item) => <Link className="admin-activity-row" key={item.id} to={`/admin/enquiries/${item.id}`}><span className="admin-activity-avatar"><FileText size={17} /></span><span className="admin-activity-main"><strong>{item.client.space_type}</strong><small>{formatDateTime(item.created_at)}</small></span><StatusBadge value={item.status} /></Link>)}</div> : <p className="admin-empty-copy">No enquiry history has been recorded.</p>}
          </section>
          <section className="admin-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Delivery</p><h2>Linked projects</h2></div><Link to={`/admin/projects/new?client_id=${client.id}`}><Plus size={15} /> Add project</Link></div>
            {projects.length ? <div className="admin-activity-list">{projects.map((item) => <Link className="admin-project-row" key={item.id} to={`/admin/projects/${item.id}`}><span className="admin-activity-avatar project-avatar"><CalendarDays size={17} /></span><span className="admin-activity-main"><strong>{item.name}</strong><small>{item.status} · {item.progress}% complete</small></span><StatusBadge value={projectStatusTone(item.status)} /></Link>)}</div> : <p className="admin-empty-copy">No projects are linked to this client yet.</p>}
          </section>
        </div>
        <aside className="admin-detail-aside">
          <section className="admin-card admin-note-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Private staff record</p><h2>Internal notes</h2></div></div>
            <form className="admin-note-form" onSubmit={addNote}><label htmlFor="client-note">Add a dated note</label><textarea id="client-note" value={note} onChange={(event) => setNote(event.target.value)} rows={4} maxLength={4000} required /><button className="button" type="submit" disabled={saving || !note.trim()}><Plus size={15} /> Add note</button></form>
            {notes.length ? <div className="admin-notes-list">{notes.map((item) => <article className="admin-note-item" key={item.id}><time>{formatDateTime(item.created_at)}</time><p>{item.note}</p></article>)}</div> : <p className="admin-empty-copy">Notes are visible only to authorized studio staff.</p>}
          </section>
          <section className="admin-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Next actions</p><h2>Follow-ups</h2></div><Link to={`/admin/follow-ups/new?client_id=${client.id}`} aria-label="Add follow-up"><Plus size={17} /></Link></div>
            {followUps.length ? <div className="admin-compact-list">{followUps.map((item) => <div className="admin-compact-row" key={item.id}><span className={item.completed_at ? "admin-followup-check is-complete" : "admin-followup-check"}>{item.completed_at ? <Check size={13} /> : <CalendarDays size={13} />}</span><span><strong>{formatDateTime(item.scheduled_at)}</strong><small>{item.note || "Client follow-up"} {item.completed_at ? "· Completed" : ""}</small></span></div>)}</div> : <p className="admin-empty-copy">No follow-ups scheduled.</p>}
          </section>
          <section className="admin-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Secure files</p><h2>Documents & images</h2></div><label className="admin-icon-button" title="Upload client file"><Upload size={16} /><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div>
            <p className="admin-file-hint">JPEG, PNG, WebP or PDF · max 10 MB</p>
            {files.length ? <div className="admin-file-list">{files.map((file) => <div className="admin-file-row" key={file.id}><span>{file.content_type === "application/pdf" ? <FileText size={17} /> : <FileImage size={17} />}</span><a href={file.download_url} target="_blank" rel="noreferrer">{file.file_name}</a><button type="button" aria-label={`Delete ${file.file_name}`} onClick={() => void removeFile(file)}><Trash2 size={14} /></button></div>)}</div> : <p className="admin-empty-copy">No documents or images uploaded.</p>}
          </section>
        </aside>
      </div>
    </section>
  );
}

export function EnquiryListPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [items, setItems] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    try {
      setItems(await listEnquiries({ search, status }));
      setError("");
    } catch (cause) {
      setError(getError(cause, "Could not load enquiries."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, [search, status]);

  return (
    <section className="admin-page">
      <PageHeading eyebrow="Website and studio inbox" title="Enquiries" />
      <div className="admin-filter-bar">
        <label className="admin-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Search enquiries" placeholder="Search name, email or phone" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label><span>Enquiry status</span><select aria-label="Filter enquiries by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{ENQUIRY_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
      </div>
      {error && <ActionError message={error} />}
      {loading ? <PageMessage title="Enquiries">Loading incoming enquiries…</PageMessage> : items.length ? (
        <div className="admin-enquiry-list">{items.map((item) => <article className="admin-card admin-enquiry-card" key={item.id}>
          <div className="admin-enquiry-main"><span className="admin-activity-avatar">{item.client.name.slice(0, 1).toUpperCase()}</span><div><Link to={`/admin/enquiries/${item.id}`} className="admin-enquiry-name">{item.client.name}</Link><p>{item.client.space_type} · {formatDateTime(item.created_at)}</p><p className="admin-enquiry-message">{item.client.message}</p><div className="admin-enquiry-contact">{item.client.email && <a href={`mailto:${item.client.email}`}>{item.client.email}</a>}{item.client.phone && <a href={`tel:${item.client.phone}`}>{item.client.phone}</a>}</div></div></div>
          <div className="admin-enquiry-actions"><StatusBadge value={item.status} /><Link className="button secondary" to={`/admin/enquiries/${item.id}`}>Open enquiry <ArrowUpRight size={15} /></Link></div>
        </article>)}</div>
      ) : <PageMessage title="No enquiries found">{search || status ? "Try changing the search or status filter." : "Website enquiries will appear here as soon as a visitor submits the contact form."}</PageMessage>}
    </section>
  );
}

export function EnquiryDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<Enquiry | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [notes, setNotes] = useState<ClientNote[]>([]);
  const [note, setNote] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      const [enquiry, staff, clientNotes] = await Promise.all([getEnquiry(id), listTeam(), listEnquiryNotes(id)]);
      setItem(enquiry);
      setTeam(staff);
      setNotes(clientNotes.filter((entry) => entry.enquiry_id === id));
      setError("");
    } catch (cause) {
      setError(getError(cause, "Could not load enquiry."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, [id]);

  const update = async (values: Record<string, unknown>) => {
    if (!item) return;
    setBusy(true);
    try {
      setItem(await updateEnquiry(item.id, values));
      setError("");
    } catch (cause) {
      setError(getError(cause, "Could not update enquiry."));
    } finally {
      setBusy(false);
    }
  };
  const convert = async () => {
    if (!item || !window.confirm(`Convert ${item.client.name} to an active client?`)) return;
    setBusy(true);
    try {
      const client = await convertEnquiry(item.id);
      navigate(`/admin/clients/${client.id}`);
    } catch (cause) {
      setError(getError(cause, "Could not convert enquiry."));
      setBusy(false);
    }
  };
  const saveNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item) return;
    setBusy(true);
    try {
      const savedNote = await addEnquiryNote(item.id, note.trim());
      setNotes((rows) => [savedNote, ...rows]);
      setNote("");
    } catch (cause) {
      setError(getError(cause, "Could not save enquiry note."));
    } finally {
      setBusy(false);
    }
  };
  const createFollowUpFromForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || !followUpDate) return;
    setBusy(true);
    try {
      await createFollowUp({
        client_id: item.client_id,
        enquiry_id: item.id,
        scheduled_at: `${followUpDate}T09:00:00`,
        note: `Follow-up for ${item.client.name}`,
        assigned_staff_id: item.assigned_staff_id,
      });
      await updateEnquiry(item.id, { status: "Follow-up Required", follow_up_date: followUpDate });
      setItem(await getEnquiry(item.id));
      setFollowUpDate("");
    } catch (cause) {
      setError(getError(cause, "Could not schedule follow-up."));
    } finally {
      setBusy(false);
    }
  };
  const spam = async () => {
    if (!item || !window.confirm("Delete this enquiry? Its website lead record will also be deleted if it has no other activity.")) return;
    try {
      await deleteEnquiry(item.id);
      navigate("/admin/enquiries");
    } catch (cause) {
      setError(getError(cause, "Could not delete enquiry."));
    }
  };

  if (loading) return <PageMessage title="Enquiry">Loading enquiry details…</PageMessage>;
  if (!item) return <><PageMessage title="Enquiry unavailable" tone="error">{error || "This enquiry could not be found."}</PageMessage><Link to="/admin/enquiries">Back to enquiries</Link></>;
  const client = item.client;
  const digits = (client.whatsapp || client.phone || "").replace(/\D/g, "");

  return (
    <section className="admin-page">
      <Link className="admin-back-link" to="/admin/enquiries">← All enquiries</Link>
      <PageHeading eyebrow={`Received ${formatDateTime(item.created_at)}`} title={client.name}><StatusBadge value={item.status} /></PageHeading>
      {error && <ActionError message={error} />}
      <div className="admin-detail-actions">{client.phone && <a className="button secondary" href={`tel:${client.phone}`}>Call client</a>}{client.email && <a className="button secondary" href={`mailto:${client.email}`}>Email client</a>}{digits.length >= 10 && <a className="button secondary" href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}<button className="button" type="button" onClick={() => void convert()} disabled={busy || !!item.converted_at}><UserRoundPlus size={16} /> {item.converted_at ? "Converted" : "Convert to client"}</button><button className="button danger-button" type="button" onClick={() => void spam()} disabled={busy}><Trash2 size={15} /> Delete spam</button></div>
      <div className="admin-detail-grid">
        <div className="admin-detail-primary">
          <section className="admin-card admin-enquiry-detail">
            <div className="admin-card-heading"><div><p className="eyebrow">Project brief</p><h2>{client.space_type}</h2></div></div>
            <p className="admin-enquiry-full-message">{client.message}</p>
            <dl className="admin-info-grid"><div><dt>Email</dt><dd>{client.email || "Not provided"}</dd></div><div><dt>Phone</dt><dd>{client.phone || "Not provided"}</dd></div><div><dt>WhatsApp</dt><dd>{client.whatsapp || client.phone || "Not provided"}</dd></div><div><dt>Approximate budget</dt><dd>{client.budget_estimate || "Not provided"}</dd></div><div><dt>Property type</dt><dd>{client.property_type || "Not provided"}</dd></div><div><dt>Property location</dt><dd>{client.property_location || "Not provided"}</dd></div><div><dt>Preferred design style</dt><dd>{client.preferred_style || "Not provided"}</dd></div><div><dt>Consent received</dt><dd>{item.consent_at ? formatDateTime(item.consent_at) : "Not recorded"}</dd></div></dl>
          </section>
          <section className="admin-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Internal record</p><h2>Enquiry notes</h2></div></div>
            <form className="admin-note-form" onSubmit={saveNote}><label htmlFor="enquiry-note">Add a private note</label><textarea id="enquiry-note" rows={4} maxLength={4000} value={note} onChange={(event) => setNote(event.target.value)} required /><button className="button" type="submit" disabled={busy || !note.trim()}><Plus size={15} /> Add note</button></form>
            {notes.length ? <div className="admin-notes-list">{notes.map((entry) => <article className="admin-note-item" key={entry.id}><time>{formatDateTime(entry.created_at)}</time><p>{entry.note}</p></article>)}</div> : <p className="admin-empty-copy">No internal notes yet.</p>}
          </section>
        </div>
        <aside className="admin-detail-aside">
          <section className="admin-card admin-workflow-card">
            <div className="admin-card-heading"><div><p className="eyebrow">Workflow</p><h2>Manage enquiry</h2></div></div>
            <label className="admin-field"><span>Status</span><select value={item.status} disabled={busy} onChange={(event) => void update({ status: event.target.value })}>{ENQUIRY_STATUSES.map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="admin-field"><span>Assigned staff member</span><select value={item.assigned_staff_id ?? ""} disabled={busy} onChange={(event) => void update({ assigned_staff_id: event.target.value || null })}><option value="">Unassigned</option>{team.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select></label>
            <form className="admin-followup-form" onSubmit={createFollowUpFromForm}><label className="admin-field"><span>Schedule follow-up</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={followUpDate} onChange={(event) => setFollowUpDate(event.target.value)} required /></label><button className="button secondary" type="submit" disabled={busy || !followUpDate}><CalendarDays size={15} /> Save follow-up</button></form>
            {item.follow_up_date && <p className="admin-help-copy">Next follow-up: {formatDate(item.follow_up_date)}</p>}
          </section>
          <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Client record</p><h2>Related profile</h2></div></div><Link className="admin-related-client" to={`/admin/clients/${client.id}`}><span className="admin-activity-avatar">{client.name.slice(0, 1).toUpperCase()}</span><span><strong>{client.name}</strong><small>{client.email || client.phone}</small></span><ArrowUpRight size={15} /></Link></section>
        </aside>
      </div>
    </section>
  );
}

export function ProjectListPage() {
  const [status, setStatus] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    listProjects({ status }).then((rows) => { if (active) setProjects(rows); })
      .catch((cause: unknown) => { if (active) setError(getError(cause, "Could not load projects.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status]);
  return (
    <section className="admin-page">
      <PageHeading eyebrow="Delivery and progress" title="Projects"><Link className="button" to="/admin/projects/new"><Plus size={16} /> Create project</Link></PageHeading>
      <div className="admin-filter-bar"><label><span>Project status</span><select aria-label="Filter projects by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All project statuses</option>{PROJECT_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {error && <ActionError message={error} />}
      {loading ? <PageMessage title="Client projects">Loading project records…</PageMessage> : projects.length ? <div className="admin-project-grid">{projects.map((project) => <article className="admin-card admin-project-card" key={project.id}><div className="admin-project-card-top"><span className="admin-project-icon"><CalendarDays size={18} /></span><StatusBadge value={project.status} /></div><Link to={`/admin/projects/${project.id}`} className="admin-project-title">{project.name}</Link><p className="admin-project-client"><Link to={`/admin/clients/${project.client_id}`}>{project.client_name}</Link></p><p className="admin-project-description">{project.description || "No project description added."}</p><div className="admin-project-progress"><div><span>Progress</span><strong>{project.progress}%</strong></div><span className="admin-progress-track"><span style={{ width: `${project.progress}%` }} /></span></div><div className="admin-project-footer"><span>Budget <strong>{money(project.budget)}</strong></span><span>Expected <strong>{formatDate(project.expected_completion_date)}</strong></span></div><Link className="admin-card-link" to={`/admin/projects/${project.id}`}>Open project <ArrowUpRight size={15} /></Link></article>)}</div> : <PageMessage title="No client projects yet">Create a project and link it to a client to begin tracking delivery.</PageMessage>}
    </section>
  );
}

export function ProjectFormPage() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [values, setValues] = useState({
    client_id: params.get("client_id") ?? "",
    name: "",
    description: "",
    status: "Planning" as ProjectStatus,
    progress: 0,
    budget: "",
    start_date: "",
    expected_completion_date: "",
  });
  const [images, setImages] = useState<ProjectImage[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = Boolean(id);

  useEffect(() => {
    let active = true;
    listClients({ limit: 100 })
      .then((result) => {
        if (!active) return;
        setClients(result.items);
      })
      .catch((cause: unknown) => { if (active) setError(getError(cause, "Could not load client choices.")); });
    if (id) {
      listProjects().then((rows) => {
        const project = rows.find((item) => item.id === id);
        if (!project) throw new Error("Project was not found.");
        if (!active) return undefined;
        setValues({
          client_id: project.client_id,
          name: project.name,
          description: project.description,
          status: project.status,
          progress: project.progress,
          budget: project.budget?.toString() ?? "",
          start_date: project.start_date ?? "",
          expected_completion_date: project.expected_completion_date ?? "",
        });
        return listProjectImages(project.id);
      }).then((items) => { if (active && items) setImages(items); }).catch((cause: unknown) => { if (active) setError(getError(cause, "Could not load project.")); });
    }
    return () => { active = false; };
  }, [id]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...values,
      progress: Number(values.progress),
      budget: values.budget ? Number(values.budget) : null,
      start_date: values.start_date || null,
      expected_completion_date: values.expected_completion_date || null,
    };
    try {
      const project = editing ? await updateProject(id, payload) : await createProject(payload);
      if (!editing) {
        navigate(`/admin/projects/${project.id}`);
      }
    } catch (cause) {
      setError(getError(cause, "Could not save project."));
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!editing || !window.confirm("Delete this project and its uploaded project images?")) return;
    setSaving(true);
    try {
      await deleteProject(id);
      navigate("/admin/projects");
    } catch (cause) {
      setError(getError(cause, "Could not delete project."));
      setSaving(false);
    }
  };
  const upload = async (file?: File) => {
    if (!file || !editing) return;
    try {
      const image = await uploadProjectImage(id, file);
      setImages((items) => [image, ...items]);
    } catch (cause) {
      setError(getError(cause, "Could not upload project image."));
    }
  };
  const removeImage = async (image: ProjectImage) => {
    if (!window.confirm(`Delete ${image.file_name}?`)) return;
    try {
      await deleteProjectImage(id, image.id);
      setImages((items) => items.filter((item) => item.id !== image.id));
    } catch (cause) {
      setError(getError(cause, "Could not delete project image."));
    }
  };
  const change = (field: keyof typeof values, value: string | number) => setValues((current) => ({ ...current, [field]: value }));
  return (
    <section className="admin-page">
      <Link className="admin-back-link" to="/admin/projects">← All projects</Link>
      <PageHeading eyebrow="Project delivery" title={editing ? values.name || "Edit project" : "Create a project"} />
      <form className="admin-card admin-editor" onSubmit={submit}>
        <div className="admin-form-grid">
          <label className="admin-field admin-field-full"><span>Project name</span><input value={values.name} onChange={(event) => change("name", event.target.value)} maxLength={160} required /></label>
          <label className="admin-field"><span>Linked client</span><select value={values.client_id} onChange={(event) => change("client_id", event.target.value)} required><option value="">Choose a client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name} · {client.space_type}</option>)}</select></label>
          <label className="admin-field"><span>Status</span><select value={values.status} onChange={(event) => change("status", event.target.value)}>{PROJECT_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="admin-field"><span>Progress ({values.progress}%)</span><input type="range" min="0" max="100" value={values.progress} onChange={(event) => change("progress", Number(event.target.value))} /></label>
          <label className="admin-field"><span>Budget</span><input type="number" min="0" step="1000" value={values.budget} onChange={(event) => change("budget", event.target.value)} /></label>
          <label className="admin-field"><span>Start date</span><input type="date" value={values.start_date} onChange={(event) => change("start_date", event.target.value)} /></label>
          <label className="admin-field"><span>Expected completion</span><input type="date" value={values.expected_completion_date} onChange={(event) => change("expected_completion_date", event.target.value)} /></label>
          <label className="admin-field admin-field-full"><span>Project description</span><textarea rows={6} value={values.description} onChange={(event) => change("description", event.target.value)} maxLength={10000} /></label>
        </div>
        {error && <ActionError message={error} />}
        <div className="admin-form-actions"><Link className="button secondary" to="/admin/projects">Cancel</Link><button className="button" type="submit" disabled={saving || !clients.length}>{saving ? "Saving…" : editing ? "Save project" : "Create project"}</button>{editing && <button className="button danger-button" type="button" onClick={() => void remove()} disabled={saving}><Trash2 size={15} /> Delete project</button>}</div>
      </form>
      {editing && <section className="admin-card admin-image-manager"><div className="admin-card-heading"><div><p className="eyebrow">Project gallery</p><h2>Images</h2></div><label className="button secondary"><Upload size={15} /> Upload image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div><p className="admin-help-copy">JPEG, PNG or WebP · max 10 MB · images are only available to signed-in staff.</p><div className="admin-image-grid">{images.map((image) => <figure key={image.id}><img src={image.download_url} alt={image.file_name} /><figcaption><span>{image.file_name}</span><button type="button" aria-label={`Delete ${image.file_name}`} onClick={() => void removeImage(image)}><Trash2 size={14} /></button></figcaption></figure>)}{!images.length && <p className="admin-empty-copy">No project images uploaded yet.</p>}</div></section>}
    </section>
  );
}

export function FollowUpListPage() {
  const [items, setItems] = useState<FollowUp[]>([]);
  const [includeCompleted, setIncludeCompleted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    setLoading(true);
    try {
      setItems(await listFollowUps(includeCompleted));
      setError("");
    } catch (cause) {
      setError(getError(cause, "Could not load follow-ups."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, [includeCompleted]);

  const complete = async (item: FollowUp) => {
    try {
      await updateFollowUp(item.id, { completed: !item.completed_at });
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not update follow-up."));
    }
  };
  const remove = async (item: FollowUp) => {
    if (!window.confirm("Delete this follow-up?")) return;
    try {
      await deleteFollowUp(item.id);
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not delete follow-up."));
    }
  };
  const groups = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const upcoming = items.filter((item) => !item.completed_at && new Date(item.scheduled_at).getTime() >= start);
    const overdue = items.filter((item) => !item.completed_at && new Date(item.scheduled_at).getTime() < start);
    const completed = items.filter((item) => !!item.completed_at);
    return { overdue, upcoming, completed };
  }, [items]);
  const sections: [string, FollowUp[]][] = [
    ["Overdue", groups.overdue], ["Upcoming", groups.upcoming], ["Completed", groups.completed],
  ];
  return (
    <section className="admin-page">
      <PageHeading eyebrow="Client care" title="Follow-ups"><Link className="button" to="/admin/follow-ups/new"><Plus size={16} /> Schedule follow-up</Link></PageHeading>
      <label className="admin-check-toggle"><input type="checkbox" checked={includeCompleted} onChange={(event) => setIncludeCompleted(event.target.checked)} /> Include completed follow-ups</label>
      {error && <ActionError message={error} />}
      {loading ? <PageMessage title="Follow-ups">Loading scheduled actions…</PageMessage> : sections.map(([title, rows]) => <section className="admin-followup-section" key={title}><div className="admin-section-title"><h2>{title}</h2><span>{rows.length}</span></div>{rows.length ? <div className="admin-followup-list">{rows.map((item) => <article className="admin-card admin-followup-card" key={item.id}><button className={`admin-followup-check${item.completed_at ? " is-complete" : ""}`} type="button" aria-label={item.completed_at ? "Mark follow-up incomplete" : "Mark follow-up complete"} onClick={() => void complete(item)}>{item.completed_at ? <Check size={15} /> : null}</button><div className="admin-followup-content"><Link to={`/admin/clients/${item.client_id}`}>{item.client_name}</Link><p>{item.note || "Client follow-up"}</p><small>{formatDateTime(item.scheduled_at)}</small></div><button className="admin-icon-delete" type="button" aria-label="Delete follow-up" onClick={() => void remove(item)}><Trash2 size={15} /></button></article>)}</div> : <p className="admin-empty-copy">Nothing in this group.</p>}</section>)}
    </section>
  );
}

export function FollowUpFormPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [clientId, setClientId] = useState(params.get("client_id") ?? "");
  const [scheduledAt, setScheduledAt] = useState("");
  const [assignedStaffId, setAssignedStaffId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    Promise.all([listClients({ limit: 100 }), listTeam()])
      .then(([clientResult, staff]) => { setClients(clientResult.items); setTeam(staff); })
      .catch((cause: unknown) => setError(getError(cause, "Could not load clients and staff.")));
  }, []);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createFollowUp({ client_id: clientId, scheduled_at: scheduledAt, assigned_staff_id: assignedStaffId || null, note: note.trim() });
      navigate("/admin/follow-ups");
    } catch (cause) {
      setError(getError(cause, "Could not schedule follow-up."));
    } finally {
      setSaving(false);
    }
  };
  return <section className="admin-page"><Link className="admin-back-link" to="/admin/follow-ups">← All follow-ups</Link><PageHeading eyebrow="Client care" title="Schedule a follow-up" /><form className="admin-card admin-editor" onSubmit={submit}><div className="admin-form-grid"><label className="admin-field admin-field-full"><span>Client</span><select value={clientId} onChange={(event) => setClientId(event.target.value)} required><option value="">Choose a client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name} · {client.space_type}</option>)}</select></label><label className="admin-field"><span>Date and time</span><input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required /></label><label className="admin-field"><span>Assigned to</span><select value={assignedStaffId} onChange={(event) => setAssignedStaffId(event.target.value)}><option value="">Unassigned</option>{team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label className="admin-field admin-field-full"><span>Note</span><textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} maxLength={4000} /></label></div><ActionError message={error} /><div className="admin-form-actions"><Link className="button secondary" to="/admin/follow-ups">Cancel</Link><button className="button" type="submit" disabled={saving}>{saving ? "Saving…" : "Schedule follow-up"}</button></div></form></section>;
}

export function TeamPage() {
  const { user } = useAdminAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [accounts, setAccounts] = useState<AdminUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [role, setRole] = useState<"admin" | "staff">("staff");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const isAdmin = user?.role === "admin";

  const refresh = async () => {
    try {
      const [staff, admins] = await Promise.all([listTeam(true), isAdmin ? listAdminUsers() : Promise.resolve([])]);
      setMembers(staff);
      setAccounts(admins);
      setError("");
    } catch (cause) {
      setError(getError(cause, "Could not load team records."));
    }
  };
  useEffect(() => { void refresh(); }, [isAdmin]);

  const addStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await createTeamMember({ name: name.trim(), email: email.trim(), title: title.trim() });
      setName(""); setEmail(""); setTitle("");
      setMessage("Team member added.");
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not add team member."));
    } finally {
      setBusy(false);
    }
  };
  const addAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await createAdminUser({ email: accountEmail.trim(), role });
      setAccountEmail("");
      setMessage("Account created. The user will receive a one-time password setup link if SMTP is configured.");
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not create account."));
    } finally {
      setBusy(false);
    }
  };
  const toggleStaff = async (member: TeamMember) => {
    try {
      await updateTeamMember(member.id, { is_active: !member.is_active });
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not update team member."));
    }
  };
  const toggleAccount = async (account: AdminUser) => {
    try {
      await updateAdminUser(account.id, { is_active: !account.is_active });
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not update admin account."));
    }
  };
  const changeRole = async (account: AdminUser, nextRole: "admin" | "staff") => {
    try {
      await updateAdminUser(account.id, { role: nextRole });
      await refresh();
    } catch (cause) {
      setError(getError(cause, "Could not change role."));
    }
  };

  return (
    <section className="admin-page">
      <PageHeading eyebrow="People and access" title="Team members" />
      {error && <ActionError message={error} />}{message && <p className="admin-success-banner" role="status">{message}</p>}
      <div className="admin-team-grid">
        {isAdmin && <section className="admin-card admin-editor"><div className="admin-card-heading"><div><p className="eyebrow">Studio directory</p><h2>Add a team member</h2></div></div><form className="admin-stack-form" onSubmit={addStaff}><label className="admin-field"><span>Full name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label><label className="admin-field"><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label><label className="admin-field"><span>Title</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} /></label><button className="button" type="submit" disabled={busy}><Plus size={15} /> Add member</button></form></section>}
        {isAdmin && <section className="admin-card admin-editor"><div className="admin-card-heading"><div><p className="eyebrow">Secure access</p><h2>Create a sign-in account</h2></div></div><p className="admin-help-copy">A one-time setup link is emailed to the new administrator or staff member. SMTP must be configured.</p><form className="admin-stack-form" onSubmit={addAccount}><label className="admin-field"><span>Admin email</span><input type="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} maxLength={254} required /></label><label className="admin-field"><span>Role</span><select value={role} onChange={(event) => setRole(event.target.value as "admin" | "staff")}><option value="staff">Studio staff</option><option value="admin">Administrator</option></select></label><button className="button" type="submit" disabled={busy}><UserRoundPlus size={15} /> Create account</button></form></section>}
      </div>
      <section className="admin-card admin-list-card"><div className="admin-card-heading"><div><p className="eyebrow">Assignments</p><h2>Studio directory</h2></div></div><div className="admin-team-list">{members.map((member) => <article className="admin-team-row" key={member.id}><span className="admin-table-avatar">{member.name.slice(0, 1).toUpperCase()}</span><div className="admin-team-main"><strong>{member.name}</strong><small>{member.title || "Studio team"} · {member.email}</small></div><span className={`admin-account-state${member.is_active ? " is-active" : ""}`}>{member.is_active ? "Active" : "Inactive"}</span><button className="button secondary" type="button" onClick={() => void toggleStaff(member)}>{member.is_active ? "Deactivate" : "Reactivate"}</button></article>)}{!members.length && <p className="admin-empty-copy">Add team members for assignment and follow-up ownership.</p>}</div></section>
      {isAdmin && <section className="admin-card admin-list-card"><div className="admin-card-heading"><div><p className="eyebrow">Authentication</p><h2>Admin accounts</h2></div></div><div className="admin-team-list">{accounts.map((account) => <article className="admin-team-row" key={account.id}><span className="admin-table-avatar">{account.email.slice(0, 1).toUpperCase()}</span><div className="admin-team-main"><strong>{account.email}</strong><small>Created {formatDate(account.created_at)}</small></div><label className="admin-role-select"><span className="sr-only">Role for {account.email}</span><select value={account.role} onChange={(event) => void changeRole(account, event.target.value as "admin" | "staff")} disabled={account.id === user?.id}><option value="admin">Administrator</option><option value="staff">Staff</option></select></label><span className={`admin-account-state${account.is_active ? " is-active" : ""}`}>{account.is_active ? "Active" : "Inactive"}</span><button className="button secondary" type="button" disabled={account.id === user?.id} onClick={() => void toggleAccount(account)}>{account.is_active ? "Deactivate" : "Reactivate"}</button></article>)}{!accounts.length && <p className="admin-empty-copy">No admin accounts.</p>}</div></section>}
    </section>
  );
}

export function ReportsPage() {
  const { user } = useAdminAuth();
  const [report, setReport] = useState<Awaited<ReturnType<typeof getReportSummary>> | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { getReportSummary().then(setReport).catch((cause: unknown) => setError(getError(cause, "Could not load reports."))); }, []);
  const exportActivity = async () => {
    try {
      await downloadCsv("/admin/reports/activity.csv", `leo-activity-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (cause) {
      setError(getError(cause, "Could not export activity."));
    }
  };
  const makeBars = (title: string, values: Record<string, number>) => {
    const max = Math.max(1, ...Object.values(values));
    return <section className="admin-card admin-report-card"><div className="admin-card-heading"><div><p className="eyebrow">Breakdown</p><h2>{title}</h2></div></div>{Object.keys(values).length ? <div className="admin-bars">{Object.entries(values).map(([label, value]) => <div className="admin-bar-row" key={label}><span>{label}</span><div className="admin-bar-track"><span style={{ width: `${Math.max(2, (value / max) * 100)}%` }} /></div><strong>{value}</strong></div>)}</div> : <p className="admin-empty-copy">No records to report yet.</p>}</section>;
  };
  return <section className="admin-page"><PageHeading eyebrow="Studio performance" title="Reports">{user?.role === "admin" && <button className="button secondary" type="button" onClick={() => void exportActivity()}><Download size={15} /> Export activity</button>}</PageHeading>{error && <ActionError message={error} />}{report ? <><div className="admin-metric-grid report-metrics"><article className="admin-stat-card"><span className="admin-stat-label">Project value added this month</span><strong>{money(report.project_value_added_this_month)}</strong><small>Based on project budgets</small></article><article className="admin-stat-card"><span className="admin-stat-label">Report generated</span><strong className="report-date">{formatDateTime(report.generated_at)}</strong><small>Live database summary</small></article></div><div className="admin-dashboard-grid">{makeBars("Enquiries by status", report.enquiries_by_status)}{makeBars("Projects by status", report.projects_by_status)}</div></> : !error ? <PageMessage title="Reports">Loading live report data…</PageMessage> : null}</section>;
}

export function SettingsPage() {
  const { user } = useAdminAuth();
  return <section className="admin-page"><PageHeading eyebrow="Your workspace" title="Settings" /><section className="admin-card admin-settings-card"><div className="admin-card-heading"><div><p className="eyebrow">Signed-in account</p><h2>Account details</h2></div></div><dl className="admin-info-grid"><div><dt>Email</dt><dd>{user?.email}</dd></div><div><dt>Role</dt><dd>{user?.role === "admin" ? "Administrator" : "Studio staff"}</dd></div></dl><p className="admin-help-copy">Sessions expire automatically. To change your password, sign out and use the password recovery link on the sign-in screen. New staff access can be managed by an administrator from Team members.</p><Link className="button secondary" to="/admin/forgot-password">Request a password reset</Link></section><section className="admin-card admin-settings-card"><div className="admin-card-heading"><div><p className="eyebrow">Security</p><h2>Privacy and access</h2></div></div><p className="admin-help-copy">Client records, notes, and uploaded files are served only through authenticated API endpoints. Files are stored outside the public web directory. Do not share your signed-in device, and contact an administrator to remove access when a team member leaves.</p></section></section>;
}

export function NotificationsPage() {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { listEnquiries({ status: "New" }).then(setItems).catch((cause: unknown) => setError(getError(cause, "Could not load notifications."))); }, []);
  return <section className="admin-page"><PageHeading eyebrow="Inbox alerts" title="Notifications" />{error && <ActionError message={error} />}{items.length ? items.map((item) => <Link className="admin-card admin-notification-row" key={item.id} to={`/admin/enquiries/${item.id}`}><CircleAlert size={18} /><span><strong>New enquiry from {item.client.name}</strong><small>{item.client.space_type} · {formatDateTime(item.created_at)}</small></span><ArrowUpRight size={15} /></Link>) : <PageMessage title="All caught up">No new enquiries need review.</PageMessage>}</section>;
}
