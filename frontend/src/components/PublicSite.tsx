import { useEffect, useMemo, useState, type FormEvent } from "react";
import { m } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SITE, formatArea } from "../content/site";
import {
  getPublicPortfolio,
  getPublicServices,
  isSampleImageUrl,
  isSamplePortfolioProject,
  portfolioProjectDisplayTitle,
  type PortfolioProject,
  type StudioService,
} from "../content/publicApi";
import { parseContact } from "../lib/contact";
import { useStudioProfile } from "./StudioProfileContext";
import { Reveal } from "./Reveal";
import { Seo } from "./Seo";
import { RoomIllustration } from "./RoomIllustration";
import { StudioImage } from "./StudioImage";

const SERVICE_NAMES = [
  "Residential Interior Design",
  "Luxury Home Interiors",
  "Modular Kitchen Design",
  "Bedroom Design",
  "Living Room Design",
  "Commercial Interior Design",
  "Space Planning",
  "3D Interior Visualization",
  "Interior Design Consultation",
];

const estimateMoney = (amount: number) => {
  const lakh = amount / 100_000;
  return lakh >= 100
    ? `₹${(lakh / 100).toFixed(1)} crore`
    : `₹${lakh.toFixed(1)} lakh`;
};

export interface EnquiryPayload {
  name: string;
  email: string | null;
  phone: string | null;
  spaceType: string;
  message: string;
  budgetEstimate: string | null;
  consent: boolean;
  website: string;
}

interface ContactFormProps {
  budgetEstimate: string;
  onSubmit: (payload: EnquiryPayload) => Promise<void>;
  initialSpaceType?: string;
  serviceOptions?: string[];
}

export function ContactForm({
  budgetEstimate,
  onSubmit,
  initialSpaceType,
  serviceOptions = SERVICE_NAMES,
}: ContactFormProps) {
  const { profile } = useStudioProfile();
  const availableServices = serviceOptions.length ? serviceOptions : SERVICE_NAMES;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [spaceType, setSpaceType] = useState(initialSpaceType ?? availableServices[0]);
  const [projectBudget, setProjectBudget] = useState("Not sure yet");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"error" | "success" | "">("");
  const [sending, setSending] = useState(false);
  const brief = [
    `Name: ${name || "—"}`,
    `Email: ${email || "—"}`,
    `Phone: ${phone || "—"}`,
    `Service: ${spaceType}`,
    `Budget: ${projectBudget}`,
    budgetEstimate ? `Estimator: ${budgetEstimate}` : "",
    "",
    message || "(No project note added)",
  ]
    .filter((line) => line !== "")
    .join("\n");

  useEffect(() => {
    if (initialSpaceType) setSpaceType(initialSpaceType);
  }, [initialSpaceType]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("");
    setStatusType("");
    const trimmedName = name.trim();
    const parsedEmail = email.trim() ? parseContact(email)?.email ?? null : null;
    const parsedPhone = phone.trim() ? parseContact(phone)?.phone ?? null : null;

    if (!trimmedName) {
      setStatus("Please enter your name.");
      setStatusType("error");
      document.getElementById("visitor-name")?.focus();
      return;
    }
    if (email.trim() && !parsedEmail) {
      setStatus("Please enter a valid email address.");
      setStatusType("error");
      document.getElementById("visitor-email")?.focus();
      return;
    }
    if (phone.trim() && !parsedPhone) {
      setStatus("Please enter a valid phone number with at least 10 digits.");
      setStatusType("error");
      document.getElementById("visitor-phone")?.focus();
      return;
    }
    if (!parsedEmail && !parsedPhone) {
      setStatus("Please provide an email address or a phone number.");
      setStatusType("error");
      document.getElementById("visitor-email")?.focus();
      return;
    }
    if (!message.trim()) {
      setStatus("Please add a short description of your project.");
      setStatusType("error");
      document.getElementById("visitor-message")?.focus();
      return;
    }
    if (!consent) {
      setStatus("Please consent to being contacted about your enquiry.");
      setStatusType("error");
      return;
    }
    if (honeypot) {
      setStatus("The enquiry could not be submitted. Please try again.");
      setStatusType("error");
      return;
    }

    const payload: EnquiryPayload = {
      name: trimmedName,
      email: parsedEmail,
      phone: parsedPhone,
      spaceType,
      message: message.trim(),
      budgetEstimate:
        [projectBudget, budgetEstimate].filter(Boolean).join(" · ") || null,
      consent: true,
      website: honeypot,
    };

    setSending(true);
    try {
      await onSubmit(payload);
      setStatus(`Thank you. Your enquiry has been sent to ${profile.owner_name}.`);
      setStatusType("success");
      setName("");
      setEmail("");
      setPhone("");
      setSpaceType(initialSpaceType ?? availableServices[0]);
      setProjectBudget("Not sure yet");
      setMessage("");
      setConsent(false);
      setHoneypot("");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `Your enquiry could not be saved. ${error.message}`
          : "Your enquiry could not be saved. Please try again.",
      );
      setStatusType("error");
    } finally {
      setSending(false);
    }
  };

  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(brief);
      setStatus("Brief copied.");
      setStatusType("success");
    } catch {
      setStatus("Clipboard access is unavailable. Select and copy the brief above.");
      setStatusType("error");
    }
  };

  return (
    <form className="contact-form premium-contact-form" onSubmit={submit} noValidate>
      <div className="form-field">
        <label htmlFor="visitor-name">Full name</label>
        <input id="visitor-name" name="name" type="text" autoComplete="name" maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="visitor-email">Email address</label>
        <input id="visitor-email" name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="visitor-phone">Phone number</label>
        <input id="visitor-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} />
        <span className="form-hint">Share at least one way for Pavan to reach you.</span>
      </div>
      <div className="form-field full">
        <label htmlFor="space-type">Service you’re interested in</label>
        <select id="space-type" name="spaceType" value={spaceType} onChange={(event) => setSpaceType(event.target.value)}>
          {availableServices.map((service) => <option key={service}>{service}</option>)}
        </select>
      </div>
      <div className="form-field full">
        <label htmlFor="project-budget">Project budget</label>
        <select id="project-budget" name="projectBudget" value={projectBudget} onChange={(event) => setProjectBudget(event.target.value)}>
          <option>Not sure yet</option>
          <option>Under ₹10 lakh</option>
          <option>₹10–25 lakh</option>
          <option>₹25–50 lakh</option>
          <option>₹50 lakh+</option>
        </select>
      </div>
      <div className="form-field full">
        <label htmlFor="visitor-message">Project description</label>
        <textarea id="visitor-message" name="message" rows={5} maxLength={5000} required value={message} onChange={(event) => setMessage(event.target.value)} />
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
      </div>
      <div className="form-field full consent-field">
        <label>
          <input type="checkbox" name="consent" checked={consent} onChange={(event) => setConsent(event.target.checked)} required />
          <span>I agree that {profile.owner_name} may use these details to respond to my enquiry.</span>
        </label>
        <p className="form-hint">
          Your details will only be used to follow up about this project and are stored privately for enquiry management.
        </p>
      </div>
      <div className="form-field full brief-box">
        <strong>Your brief</strong>
        <p>{brief}</p>
        <button className="button secondary" type="button" onClick={copyBrief}>Copy brief</button>
      </div>
      <div className="form-field full">
        <button className="button" type="submit" disabled={sending}>
          {sending ? "Saving enquiry…" : "Send enquiry"}
        </button>
        <p className="form-status" data-state={statusType} role="status" aria-live="polite">{status}</p>
      </div>
    </form>
  );
}

export function PublicSite({
  onSubmitEnquiry,
}: {
  onSubmitEnquiry: (payload: EnquiryPayload) => Promise<void>;
}) {
  const { profile } = useStudioProfile();
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [services, setServices] = useState<StudioService[]>([]);
  const [dataError, setDataError] = useState("");
  const [category, setCategory] = useState("All");
  const [activePalette, setActivePalette] = useState(0);
  const [area, setArea] = useState(1400);
  const [scopeIndex, setScopeIndex] = useState(1);
  const [finishIndex, setFinishIndex] = useState(0);
  const [briefEstimate, setBriefEstimate] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getPublicPortfolio(), getPublicServices()])
      .then(([projectItems, serviceItems]) => {
        if (active) {
          setProjects(projectItems);
          setServices(serviceItems);
          setDataError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setDataError(cause instanceof Error ? cause.message : "Portfolio content could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  const palette = SITE.palettes[activePalette] ?? SITE.palettes[0];
  const rate = SITE.budgetRates[scopeIndex] ?? SITE.budgetRates[1];
  const finish = SITE.finishRates[finishIndex] ?? SITE.finishRates[0];
  const estimate = `${estimateMoney(Math.round(area * rate.min * finish.multiplier))}–${estimateMoney(Math.round(area * rate.max * finish.multiplier))}`;
  const serviceOptions = services.map((service) => service.title);
  const projectFilters = useMemo(
    () => ["All", ...new Set(projects.map((project) => project.category))],
    [projects],
  );
  const visibleProjects = projects.filter(
    (project) => category === "All" || project.category === category,
  );
  const featuredProjects = visibleProjects.filter((project) => project.is_featured).slice(0, 3);

  const addEstimate = () => {
    setBriefEstimate(
      `${estimate} for ${formatArea(area)} · ${rate.name} · ${finish.name} finish. Estimate excludes taxes, appliances and civil changes.`,
    );
    document.getElementById("contact")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    window.setTimeout(
      () => document.getElementById("visitor-name")?.focus({ preventScroll: true }),
      0,
    );
  };

  return (
    <main id="top" className="home-page personal-home">
      <Seo
        title={profile.owner_name}
        description={profile.hero_description}
      />
      <section className="personal-hero page-container">
        <m.div
          className="personal-hero-copy"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="eyebrow">{profile.brand_name}</span>
          <p className="personal-hero-owner">{profile.owner_name}</p>
          <h1>{profile.hero_headline}</h1>
          <p className="personal-hero-tagline">{profile.tagline}</p>
          <p className="personal-hero-description">{profile.hero_description}</p>
          <div className="hero-actions">
            <Link className="button button-dark" to="/projects">
              Explore My Projects <ArrowUpRight aria-hidden="true" size={17} />
            </Link>
            <Link className="text-link" to="/contact">
              Contact Me <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
        </m.div>
        <figure className="personal-hero-image">
          <StudioImage
            src="/images/sample-portfolio/sample-01-cover.jpg"
            alt="Illustrative warm contemporary living-room concept"
            loading="eager"
            fetchPriority="high"
          />
          <figcaption className="sample-image-label">Illustrative sample interior</figcaption>
        </figure>
        <span className="personal-hero-note">PERSONAL PORTFOLIO · INTERIOR DESIGN</span>
      </section>

      <section className="section personal-projects-section" id="work">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">Portfolio by {profile.owner_name}</p>
              <h2>Selected projects</h2>
            </div>
            <Link className="section-heading-link" to="/projects">
              View my portfolio <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
          {dataError && <p className="public-data-warning" role="status">{dataError}</p>}
          {projectFilters.length > 1 && (
            <div className="filters" role="group" aria-label="Filter portfolio projects">
              {projectFilters.map((filter) => (
                <button className="filter-chip" type="button" aria-pressed={category === filter} key={filter} onClick={() => setCategory(filter)}>
                  {filter}
                </button>
              ))}
            </div>
          )}
          {featuredProjects.length ? (
            <div className="project-grid personal-project-grid" aria-live="polite">
              {featuredProjects.map((project, index) => (
                <Reveal key={project.id} delay={(index % 2) * 0.06}>
                  <PortfolioCard project={project} />
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="portfolio-empty-state">
              My selected portfolio projects will appear here as they are added.
            </p>
          )}
        </div>
      </section>

      <section className="home-about-section">
        <div className="page-container home-about-grid personal-about-grid">
          <Reveal className="home-about-image personal-about-image">
            <StudioImage
              src="/images/sample-portfolio/sample-12-gallery.jpg"
              alt="Illustrative residential living-room concept in a natural palette"
            />
            <span className="sample-image-label">Illustrative sample interior</span>
          </Reveal>
          <Reveal className="home-about-copy" delay={0.1}>
            <span className="eyebrow">About me · {profile.owner_name}</span>
            <h2>{profile.brand_name}</h2>
            <p>{profile.biography}</p>
            <Link className="text-link" to="/about">
              Read about my approach <ArrowUpRight aria-hidden="true" size={17} />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="section" id="services">
        <div className="wrap">
          <div className="section-head">
            <div><p className="eyebrow">Services by {profile.owner_name}</p><h2>How I can help</h2></div>
            <Link className="section-heading-link" to="/services">
              View all services <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
          {services.length ? (
            <div className="services-grid">
              {services.slice(0, 6).map((service, index) => (
                <article className="service-card personal-service-card" key={service.id}>
                  {service.image_url ? (
                    <StudioImage
                      className="service-card-image"
                      src={service.image_url}
                      alt={`${service.title}${isSampleImageUrl(service.image_url) ? " · illustrative sample interior" : ""}`}
                    />
                  ) : (
                    <div className="service-image-placeholder" aria-hidden="true">{String(index + 1).padStart(2, "0")}</div>
                  )}
                  <span className="service-index">{String(index + 1).padStart(2, "0")} / SERVICE</span>
                  <h3>{service.title}</h3>
                  <p>{service.description || "Service details available on request."}</p>
                  <Link className="service-card-link" to={`/contact?service=${encodeURIComponent(service.title)}#project-enquiry`}>
                    Discuss this service <ArrowUpRight aria-hidden="true" size={15} />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <p className="portfolio-empty-state">Services are being updated. Please get in touch to discuss your project.</p>
          )}
        </div>
      </section>

      <section className="material-story-section">
        <div className="page-container material-story-grid">
          <Reveal className="material-room-frame">
            <RoomIllustration palette={palette} />
            <div className="material-color-strip" aria-label="Illustrative room material palette">
              {palette.colors.map((color, index) => (
                <span key={palette.materials[index]} title={palette.materials[index]} style={{ backgroundColor: color }} />
              ))}
            </div>
          </Reveal>
          <Reveal className="material-story-copy" delay={0.1}>
            <span className="eyebrow">Material studies</span>
            <h2>Texture, tone, and light in conversation.</h2>
            <p>Illustrative palettes to explore material combinations and room studies.</p>
            <div className="material-palette-controls" role="group" aria-label="Room material palettes">
              {SITE.palettes.map((item, index) => (
                <button type="button" aria-pressed={index === activePalette} key={item.name} onClick={() => setActivePalette(index)}>
                  {item.name}
                </button>
              ))}
            </div>
            <p className="material-caption" aria-live="polite">{palette.name} · {palette.materials.join(" · ")}</p>
          </Reveal>
        </div>
      </section>

      <section className="section" id="budget">
        <div className="wrap budget-box">
          <div>
            <p className="eyebrow">A useful place to begin</p>
            <h2>Explore an indicative budget.</h2>
            <p className="lede">Adjust the details for a broad estimate. Final costs depend on the site and selected scope.</p>
          </div>
          <div className="budget-controls">
            <div>
              <label className="field-label" htmlFor="area"><span>Carpet area</span><output htmlFor="area">{formatArea(area)}</output></label>
              <input id="area" type="range" min="300" max="6000" step="50" value={area} onChange={(event) => setArea(Number(event.target.value))} />
            </div>
            <div>
              <label className="field-label" htmlFor="scope">Scope</label>
              <select id="scope" value={scopeIndex} onChange={(event) => setScopeIndex(Number(event.target.value))}>
                {SITE.budgetRates.map((item, index) => <option value={index} key={item.name}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="finish">Finish level</label>
              <select id="finish" value={finishIndex} onChange={(event) => setFinishIndex(Number(event.target.value))}>
                {SITE.finishRates.map((item, index) => <option value={index} key={item.name}>{item.name}</option>)}
              </select>
            </div>
            <div className="estimate" aria-live="polite">
              <span>Indicative project range</span>
              <strong>{estimate}</strong>
              <p className="budget-note">This planning estimate excludes taxes, appliances, and civil changes.</p>
            </div>
            <button className="button" type="button" onClick={addEstimate}>Add this to my brief</button>
          </div>
        </div>
      </section>

      <section className="section personal-contact-section" id="contact">
        <div className="wrap contact-grid">
          <div className="contact-copy">
            <p className="eyebrow">A personal project enquiry</p>
            <h2>Let’s begin.</h2>
            <p>Share a little about your space and what you need from it.</p>
            <Link className="text-link" to="/contact">
              View contact details <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          </div>
          <ContactForm budgetEstimate={briefEstimate} serviceOptions={serviceOptions} onSubmit={onSubmitEnquiry} />
        </div>
      </section>
    </main>
  );
}

function PortfolioCard({ project }: { project: PortfolioProject }) {
  const cover = project.images[0];
  const isSample = isSamplePortfolioProject(project);
  const title = portfolioProjectDisplayTitle(project);
  return (
    <article className="project-card personal-project-card">
      <Link className="project-open" to={`/projects/${project.slug}`} aria-label={`View ${title} project`}>
        <span className="project-image">
          {cover ? (
            <StudioImage src={cover.download_url} alt={`${title}${isSample ? " · illustrative sample interior" : " interior"}`} />
          ) : (
            <span className="project-image-placeholder">Project image to be added</span>
          )}
        </span>
        <span className="project-info">
          <span>
            <span className="eyebrow">{project.category}{isSample ? " · Illustrative sample" : ""}</span>
            <span className="project-title" role="heading" aria-level={3}>{title}</span>
          </span>
          <span className="project-type" aria-hidden="true">View project ↗</span>
        </span>
      </Link>
      {(project.area || project.design_style) && (
        <p className="project-detail">
          {project.area ? formatArea(project.area) : ""}
          {project.area && project.design_style ? " · " : ""}
          {project.design_style}
        </p>
      )}
    </article>
  );
}
