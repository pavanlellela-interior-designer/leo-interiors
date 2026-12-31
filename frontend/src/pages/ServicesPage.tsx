import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { StudioImage } from "../components/StudioImage";
import { useStudioProfile } from "../components/StudioProfileContext";
import { getPublicServices, isSampleImageUrl, type StudioService } from "../content/publicApi";

export function ServicesPage() {
  const { profile } = useStudioProfile();
  const [services, setServices] = useState<StudioService[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPublicServices()
      .then((items) => {
        if (active) {
          setServices(items);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Services could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  return (
    <main className="studio-page services-page">
      <Seo
        title={`${profile.owner_name}'s services`}
        description={`Interior design services personally offered by ${profile.owner_name} of ${profile.brand_name}.`}
      />
      <section className="page-intro page-container">
        <div className="page-intro-copy">
          <span className="eyebrow">My services</span>
          <h1>Interior design by {profile.owner_name}.</h1>
          <p>Every service is personally offered through {profile.brand_name}.</p>
        </div>
        <span className="page-index">02 / SERVICES</span>
      </section>

      <section className="service-list page-container" aria-label="Interior design services">
        {error && <p className="public-data-warning" role="alert">{error}</p>}
        {services.map((service, index) => (
          <Reveal
            className={`service-detail${index % 2 ? " service-detail-reversed" : ""}`}
            key={service.id}
            delay={index % 2 ? 0.05 : 0}
          >
            <div className="service-detail-image">
              {service.image_url ? (
                <StudioImage
                  src={service.image_url}
                  alt={`${service.title}${isSampleImageUrl(service.image_url) ? " · illustrative sample interior" : ""}`}
                />
              ) : (
                <div className="service-image-placeholder" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </div>
              )}
              <span className="service-detail-index">{String(index + 1).padStart(2, "0")}</span>
            </div>
            <div className="service-detail-copy">
              <span className="eyebrow">Service by {profile.owner_name}</span>
              <h2>{service.title}</h2>
              {service.description && <p>{service.description}</p>}
              {service.points.length > 0 && (
                <ul className="service-detail-points">
                  {service.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              )}
              {!service.description && service.points.length === 0 && (
                <p>Contact {profile.owner_name} to discuss the scope of this service.</p>
              )}
              <Link
                className="text-link"
                to={`/contact?service=${encodeURIComponent(service.title)}#project-enquiry`}
              >
                Discuss this service <ArrowUpRight aria-hidden="true" size={17} />
              </Link>
            </div>
          </Reveal>
        ))}
        {!services.length && !error && (
          <p className="portfolio-empty-state">Services are being updated. Please check back soon.</p>
        )}
      </section>

      <section className="services-bottom-cta page-container">
        <div>
          <span className="eyebrow">Not sure where to begin?</span>
          <h2>Tell me what you need from your space.</h2>
        </div>
        <Link className="button button-dark" to="/contact">
          Contact me <ArrowUpRight aria-hidden="true" size={17} />
        </Link>
      </section>
    </main>
  );
}
