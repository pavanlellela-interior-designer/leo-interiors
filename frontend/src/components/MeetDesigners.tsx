import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicDesigners } from "../designers/publicApi";
import type { PublicDesigner } from "../designers/types";
import { Reveal } from "./Reveal";

export function MeetDesigners() {
  const [designers, setDesigners] = useState<PublicDesigner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPublicDesigners()
      .then((items) => { if (active) setDesigners(items); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Designer profiles could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section className="designer-section page-container" aria-labelledby="meet-designers-title">
      <div className="designer-section-heading">
        <div>
          <span className="eyebrow">The people behind the practice</span>
          <h2 id="meet-designers-title">Meet our designers.</h2>
        </div>
        <p>Thoughtful perspectives, brought together around the way each space should feel.</p>
      </div>
      {error ? (
        <p className="designer-empty-state" role="status">{error}</p>
      ) : loading ? (
        <p className="designer-empty-state" role="status">Loading designer profiles…</p>
      ) : designers.length ? (
        <div className="designer-public-grid">
          {designers.map((designer, index) => (
            <Reveal className="designer-public-card" key={designer.slug} delay={index * 0.06}>
              <Link className="designer-public-image" to={`/designers/${designer.slug}`} aria-label={`View ${designer.name}'s profile`}>
                {designer.profile_photo_url ? (
                  <img src={designer.profile_photo_url} alt={`Portrait of ${designer.name}`} loading="lazy" />
                ) : (
                  <span className="designer-image-placeholder" aria-hidden="true">
                    {designer.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}
                  </span>
                )}
                <span className="designer-card-arrow"><ArrowUpRight size={18} /></span>
              </Link>
              <div className="designer-public-card-copy">
                <div><h3>{designer.name}</h3><span>{designer.designation}</span></div>
                <p>{designer.experience_years} years · {designer.specialization || "Interior design"}</p>
                <Link className="text-link" to={`/designers/${designer.slug}`}>
                  View profile <ArrowUpRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      ) : (
        <p className="designer-empty-state">Our designer profiles will appear here as they are published.</p>
      )}
    </section>
  );
}
