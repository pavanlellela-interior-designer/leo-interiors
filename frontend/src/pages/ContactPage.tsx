import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { ContactForm, type EnquiryPayload } from "../components/PublicSite";
import { Seo } from "../components/Seo";
import { useStudioProfile } from "../components/StudioProfileContext";
import { getPublicServices, type StudioService } from "../content/publicApi";

export function ContactPage({
  onSubmitEnquiry,
}: {
  onSubmitEnquiry: (payload: EnquiryPayload) => Promise<void>;
}) {
  const [searchParams] = useSearchParams();
  const { profile } = useStudioProfile();
  const [services, setServices] = useState<StudioService[]>([]);
  const [serviceError, setServiceError] = useState("");

  useEffect(() => {
    let active = true;
    getPublicServices()
      .then((items) => {
        if (active) {
          setServices(items);
          setServiceError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setServiceError(cause instanceof Error ? cause.message : "Services could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  const requestedService = searchParams.get("service");
  const initialSpaceType = useMemo(
    () => services.find((service) => service.title === requestedService)?.title,
    [requestedService, services],
  );
  const serviceOptions = services.map((service) => service.title);
  const whatsappNumber = profile.whatsapp.replace(/\D/g, "");
  const configuredWhatsapp = whatsappNumber.length >= 10;

  return (
    <main className="studio-page contact-page personal-contact-page">
      <Seo
        title={`Contact ${profile.owner_name}`}
        description={`Send a project enquiry to ${profile.owner_name} of ${profile.brand_name}.`}
      />
      <section className="page-intro page-container">
        <div className="page-intro-copy">
          <span className="eyebrow">Contact me</span>
          <h1>Let’s make space for a conversation.</h1>
          <p>Share a little about your project. I’ll use your brief to understand what matters to you.</p>
        </div>
        <span className="page-index">04 / CONTACT</span>
      </section>

      <section className="contact-page-grid page-container">
        <aside className="contact-aside">
          <span className="eyebrow">Pavan Lellela · {profile.brand_name}</span>
          <h2>Start with a few details.</h2>
          <p>Contact details can be updated from My Profile in the private admin area.</p>
          <div className="contact-detail-list">
            <div><MapPin size={18} aria-hidden="true" /><span><small>Location</small>{profile.location || "To be added"}</span></div>
            <div>
              <Mail size={18} aria-hidden="true" />
              <span><small>Email</small>{profile.email ? <a href={`mailto:${profile.email}`}>{profile.email}</a> : "To be added"}</span>
            </div>
            <div>
              <Phone size={18} aria-hidden="true" />
              <span><small>Phone</small>{profile.phone ? <a href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}>{profile.phone}</a> : "To be added"}</span>
            </div>
          </div>
          <div className="map-placeholder">
            <MapPin size={23} aria-hidden="true" />
            <strong>Location details</strong>
            <span>{profile.location || "A location or map can be added when details are available."}</span>
          </div>
          <a
            className="contact-whatsapp-link"
            href={configuredWhatsapp ? `https://wa.me/${whatsappNumber}` : "#project-enquiry"}
            target={configuredWhatsapp ? "_blank" : undefined}
            rel={configuredWhatsapp ? "noreferrer" : undefined}
          >
            {configuredWhatsapp ? "Continue on WhatsApp" : "Send your brief below"}
            <ArrowUpRight aria-hidden="true" size={17} />
          </a>
        </aside>

        <div className="contact-form-panel" id="project-enquiry">
          <span className="eyebrow">Project enquiry</span>
          <h2>Tell me what you’re planning.</h2>
          {serviceError && <p className="public-data-warning" role="status">{serviceError}</p>}
          <ContactForm
            budgetEstimate=""
            initialSpaceType={initialSpaceType}
            serviceOptions={serviceOptions}
            onSubmit={onSubmitEnquiry}
          />
        </div>
      </section>
      <section className="contact-bottom-note page-container">
        <p>Prefer to explore first?</p>
        <Link className="text-link" to="/projects">
          Browse my projects <ArrowUpRight aria-hidden="true" size={17} />
        </Link>
      </section>
    </main>
  );
}
