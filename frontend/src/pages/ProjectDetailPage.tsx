import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { StudioImage } from "../components/StudioImage";
import { useStudioProfile } from "../components/StudioProfileContext";
import {
  getPublicProject,
  isSamplePortfolioProject,
  portfolioProjectDisplayTitle,
  type PortfolioProject,
} from "../content/publicApi";
import { formatArea } from "../content/site";

export function ProjectDetailPage() {
  const { slug = "" } = useParams();
  const { profile } = useStudioProfile();
  const [project, setProject] = useState<PortfolioProject | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    setProject(null);
    setLoading(true);
    getPublicProject(slug)
      .then((item) => {
        if (active) {
          setProject(item);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Project could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (lightboxIndex !== null && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>(".image-lightbox-close")?.focus();
    } else if (lightboxIndex === null && dialog.open) {
      dialog.close();
    }
  }, [lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null || !project?.images.length) return;

    const handleArrowKeys = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setLightboxIndex((lightboxIndex - 1 + project.images.length) % project.images.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setLightboxIndex((lightboxIndex + 1) % project.images.length);
      }
    };
    window.addEventListener("keydown", handleArrowKeys);
    return () => window.removeEventListener("keydown", handleArrowKeys);
  }, [lightboxIndex, project?.images.length]);

  if (loading) {
    return <main className="studio-page project-not-found page-container"><p role="status">Loading project…</p></main>;
  }
  if (!project) {
    return (
      <main className="studio-page project-not-found page-container">
        <span className="eyebrow">Project unavailable</span>
        <h1>{error || "We couldn’t find that project."}</h1>
        <Link className="text-link" to="/projects">
          <ArrowLeft aria-hidden="true" size={17} /> Back to my portfolio
        </Link>
      </main>
    );
  }

  const facts = [
    project.location && ["Location", project.location],
    project.design_style && ["Design style", project.design_style],
    project.area && ["Area", formatArea(project.area)],
    project.duration && ["Timeline", project.duration],
    project.completion_year && ["Year", String(project.completion_year)],
  ].filter((item): item is [string, string] => Boolean(item));
  const isSample = isSamplePortfolioProject(project);
  const title = portfolioProjectDisplayTitle(project);
  const gallery = project.images.slice(1);

  return (
    <main className="studio-page project-detail-page personal-project-detail">
      <Seo
        title={title}
        description={project.description || `${title} interior project by ${profile.owner_name}.`}
      />
      <div className="page-container">
        <Link className="back-to-projects" to="/projects">
          <ArrowLeft aria-hidden="true" size={16} /> My portfolio
        </Link>
        <section className="project-detail-intro">
          <div>
            <span className="eyebrow">{project.category}</span>
            <h1>{title}</h1>
          </div>
          {facts.length > 0 && (
            <dl className="project-detail-facts">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </section>
        {isSample && (
          <p className="project-sample-notice">
            Illustrative sample concept. This is fictional portfolio content, not a completed client project.
          </p>
        )}

        <Reveal className="project-detail-hero personal-project-hero">
          {project.images[0] ? (
            <button
              className="image-lightbox-trigger"
              type="button"
              onClick={(event) => {
                triggerRef.current = event.currentTarget;
                setLightboxIndex(0);
              }}
              aria-label={`Open image 1 of ${project.images.length}: ${title}`}
            >
              <StudioImage
                src={project.images[0].download_url}
                alt={`${title}${isSample ? " · illustrative sample interior" : " interior"}`}
              />
            </button>
          ) : (
            <div className="project-image-placeholder project-detail-image-placeholder">
              Project image to be added
            </div>
          )}
        </Reveal>

        {(project.description || project.design_concept || project.materials) && (
          <section className="project-detail-story">
            <span className="eyebrow">Project details</span>
            <div>
              {project.description && <p>{project.description}</p>}
              {project.design_concept && (
                <>
                  <h2>Design concept</h2>
                  <p>{project.design_concept}</p>
                </>
              )}
              {project.materials && <p className="project-materials"><strong>Materials</strong> {project.materials}</p>}
            </div>
          </section>
        )}

        {!isSample && (
          <section className="project-designers personal-project-credit" aria-labelledby="project-designer-title">
            <div>
              <span className="eyebrow">Designed by</span>
              <h2 id="project-designer-title">
                <Link to="/about">{profile.owner_name}</Link>
              </h2>
              <p>{profile.brand_name}</p>
            </div>
            <Link className="text-link" to="/about">
              About the designer <ArrowUpRight aria-hidden="true" size={17} />
            </Link>
          </section>
        )}

        {gallery.length > 0 && (
          <section className="project-gallery" aria-label={`${title} project gallery`}>
            {gallery.map((image, index) => {
              const imageIndex = index + 1;
              return (
                <Reveal className="project-gallery-item" key={image.id} delay={(index % 2) * 0.06}>
                  <button
                    className="image-lightbox-trigger"
                    type="button"
                    onClick={(event) => {
                      triggerRef.current = event.currentTarget;
                      setLightboxIndex(imageIndex);
                    }}
                    aria-label={`Open image ${imageIndex + 1} of ${project.images.length}: ${title}`}
                  >
                    <StudioImage
                      src={image.download_url}
                      alt={`${title}${isSample ? " · illustrative sample interior" : " interior"}, image ${imageIndex + 1}`}
                    />
                  </button>
                </Reveal>
              );
            })}
          </section>
        )}

        <dialog
          className="image-lightbox"
          ref={dialogRef}
          aria-label={`${title} image viewer`}
          onCancel={() => setLightboxIndex(null)}
          onClose={() => {
            setLightboxIndex(null);
            triggerRef.current?.focus();
          }}
        >
          {lightboxIndex !== null && project.images[lightboxIndex] && (
            <div className="image-lightbox-content">
              <button
                className="image-lightbox-close"
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close image viewer"
              >
                <X aria-hidden="true" size={23} />
              </button>
              {project.images.length > 1 && (
                <button
                  className="image-lightbox-previous"
                  type="button"
                  onClick={() => setLightboxIndex((lightboxIndex - 1 + project.images.length) % project.images.length)}
                  aria-label="Previous image"
                >
                  <ChevronLeft aria-hidden="true" size={21} />
                </button>
              )}
              <StudioImage
                className="image-lightbox-image"
                src={project.images[lightboxIndex].download_url}
                alt={`${title}${isSample ? " · illustrative sample interior" : " interior"}, image ${lightboxIndex + 1} of ${project.images.length}`}
                loading="eager"
              />
              {project.images.length > 1 && (
                <button
                  className="image-lightbox-next"
                  type="button"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % project.images.length)}
                  aria-label="Next image"
                >
                  <ChevronRight aria-hidden="true" size={21} />
                </button>
              )}
              <p className="image-lightbox-count">
                {lightboxIndex + 1} / {project.images.length}
              </p>
            </div>
          )}
        </dialog>

        <section className="project-detail-cta">
          <div>
            <span className="eyebrow">Next, your space</span>
            <h2>Let’s talk about what you’re imagining.</h2>
          </div>
          <Link className="button button-dark" to="/contact">
            Contact {profile.owner_name} <ArrowUpRight aria-hidden="true" size={17} />
          </Link>
        </section>
      </div>
    </main>
  );
}
