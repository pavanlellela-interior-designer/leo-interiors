import { ArrowLeft, ArrowUpRight, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { getPublicDesigner } from "../designers/publicApi";
import type { PublicDesigner } from "../designers/types";

export function DesignerProfilePage() {
  const { slug = "" } = useParams();
  const [designer, setDesigner] = useState<PublicDesigner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setDesigner(null);
    getPublicDesigner(slug)
      .then((profile) => { if (active) setDesigner(profile); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "This designer profile could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (loading) {
    return <main className="studio-page page-container designer-profile-status" role="status">Loading designer profile…</main>;
  }
  if (!designer) {
    return (
      <main className="studio-page page-container project-not-found">
        <span className="eyebrow">Profile unavailable</span>
        <h1>{error || "This designer profile is not available."}</h1>
        <Link className="text-link" to="/about"><ArrowLeft size={17} /> Back to the studio</Link>
      </main>
    );
  }

  return (
    <main className="studio-page designer-profile-page">
      <Seo title={`${designer.name} — Designer`} description={designer.bio || `${designer.designation} at LEO Interior Designer.`} />
      <div className="page-container">
        <Link className="back-to-projects" to="/about"><ArrowLeft aria-hidden="true" size={16} /> Meet the studio</Link>
        <section className="designer-profile-hero">
          <Reveal className="designer-profile-portrait">
            {designer.profile_photo_url ? (
              <img src={designer.profile_photo_url} alt={`Portrait of ${designer.name}`} />
            ) : (
              <span className="designer-image-placeholder" aria-hidden="true">
                {designer.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}
              </span>
            )}
          </Reveal>
          <Reveal className="designer-profile-copy" delay={0.1}>
            <span className="eyebrow">{designer.designation}</span>
            <h1>{designer.name}</h1>
            <p className="designer-profile-specialty">{designer.experience_years} years of experience · {designer.specialization}</p>
            {designer.bio && <p className="designer-profile-bio">{designer.bio}</p>}
            <div className="designer-social-links">
              {designer.instagram_url && <a href={designer.instagram_url} target="_blank" rel="noreferrer"><Link2 size={16} /> Instagram <ArrowUpRight size={14} /></a>}
              {designer.linkedin_url && <a href={designer.linkedin_url} target="_blank" rel="noreferrer"><Link2 size={16} /> LinkedIn <ArrowUpRight size={14} /></a>}
            </div>
          </Reveal>
        </section>
        {designer.philosophy && (
          <section className="designer-philosophy">
            <span className="eyebrow">Design philosophy</span>
            <blockquote>{designer.philosophy}</blockquote>
          </section>
        )}
        {designer.portfolio_images.length > 0 && (
          <section className="designer-portfolio" aria-label={`${designer.name}'s portfolio`}>
            <div className="section-heading">
              <span className="eyebrow">Selected work</span>
              <h2>Details, materials, and spaces.</h2>
            </div>
            <div className="designer-portfolio-grid">
              {designer.portfolio_images.map((image) => (
                <Reveal key={image.id} className="designer-portfolio-image">
                  <img src={image.download_url} alt={`${designer.name} portfolio — ${image.file_name}`} loading="lazy" />
                </Reveal>
              ))}
            </div>
          </section>
        )}
        <section className="designer-profile-cta">
          <div><span className="eyebrow">A considered collaboration</span><h2>Planning a space of your own?</h2></div>
          <Link className="button button-dark" to="/contact">Start a conversation <ArrowUpRight size={17} /></Link>
        </section>
      </div>
    </main>
  );
}
