import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { useStudioProfile } from "../components/StudioProfileContext";
import {
  getPublicPortfolio,
  isSamplePortfolioProject,
  portfolioProjectDisplayTitle,
  type PortfolioProject,
} from "../content/publicApi";
import { formatArea } from "../content/site";
import { StudioImage } from "../components/StudioImage";

export function ProjectsPage() {
  const { profile } = useStudioProfile();
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPublicPortfolio()
      .then((items) => {
        if (active) {
          setProjects(items);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Portfolio projects could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(projects.map((project) => project.category))],
    [projects],
  );
  const visibleProjects = projects.filter(
    (project) => activeCategory === "All" || project.category === activeCategory,
  );

  return (
    <main className="studio-page projects-page">
      <Seo
        title={`${profile.owner_name}'s projects`}
        description={`Explore the interior design portfolio of ${profile.owner_name}, ${profile.brand_name}.`}
      />
      <section className="page-intro page-container">
        <div className="page-intro-copy">
          <span className="eyebrow">My portfolio</span>
          <h1>Selected projects by {profile.owner_name}.</h1>
          <p>Project descriptions and images are published from the private portfolio dashboard.</p>
        </div>
        <span className="page-index">03 / PORTFOLIO</span>
      </section>

      <section className="portfolio-section page-container" aria-label="Project portfolio">
        {error && <p className="public-data-warning" role="alert">{error}</p>}
        {projects.length > 0 && (
          <div className="portfolio-filter" role="group" aria-label="Filter projects">
            {categories.map((category) => (
              <button
                className={`portfolio-filter-button${activeCategory === category ? " is-active" : ""}`}
                type="button"
                aria-pressed={activeCategory === category}
                key={category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        )}
        {visibleProjects.length ? (
          <div className="portfolio-grid" aria-live="polite">
            {visibleProjects.map((project, index) => {
              const title = portfolioProjectDisplayTitle(project);
              const isSample = isSamplePortfolioProject(project);
              return (
                <Reveal className="portfolio-card" key={project.id} delay={(index % 3) * 0.06}>
                  <Link
                    className="portfolio-card-link"
                    to={`/projects/${project.slug}`}
                    aria-label={`View ${title} project`}
                  >
                    <span className="portfolio-card-image">
                      {project.images[0] ? (
                        <StudioImage
                          src={project.images[0].download_url}
                          alt={`${title}${isSample ? " · illustrative sample interior" : " interior"}`}
                        />
                      ) : (
                        <span className="project-image-placeholder">Project image to be added</span>
                      )}
                      <span className="portfolio-card-open" aria-hidden="true"><ArrowUpRight size={20} /></span>
                    </span>
                    <span className="portfolio-card-meta">
                      <span className="portfolio-card-title">
                        <small>{project.category}{isSample ? " · Illustrative sample" : ""}</small>
                        <strong>{title}</strong>
                      </span>
                      <span className="portfolio-card-facts">
                        {project.area && <span>{formatArea(project.area)}</span>}
                        {project.design_style && <span>{project.design_style}</span>}
                      </span>
                    </span>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        ) : !error ? (
          <p className="portfolio-empty-state">
            No portfolio projects have been published yet. Please check back soon.
          </p>
        ) : null}
      </section>
    </main>
  );
}
