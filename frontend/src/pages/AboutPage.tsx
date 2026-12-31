import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { Seo } from "../components/Seo";
import { useStudioProfile } from "../components/StudioProfileContext";

export function AboutPage() {
  const { profile } = useStudioProfile();

  return (
    <main className="studio-page about-page personal-about-page">
      <Seo
        title={`About ${profile.owner_name}`}
        description={`Meet ${profile.owner_name}, the interior designer behind ${profile.brand_name}.`}
      />
      <section className="page-intro page-container">
        <div className="page-intro-copy">
          <span className="eyebrow">About me</span>
          <h1>{profile.owner_name}</h1>
          <p>{profile.brand_name} · {profile.tagline}</p>
        </div>
        <span className="page-index">01 / ABOUT</span>
      </section>

      <section className="about-feature page-container personal-about-feature">
        <Reveal className="about-feature-image personal-profile-portrait">
          {profile.photo_url ? (
            <img src={profile.photo_url} alt={`Portrait of ${profile.owner_name}`} />
          ) : (
            <div className="portrait-placeholder">
              <span className="portrait-monogram">PL</span>
              <strong>Portrait placeholder</strong>
              <span>Upload your professional photograph from My Profile in the admin area.</span>
            </div>
          )}
        </Reveal>
        <Reveal className="about-feature-copy" delay={0.12}>
          <span className="eyebrow">My introduction</span>
          <h2>Designing spaces with purpose and feeling.</h2>
          <p>{profile.biography}</p>
          <p className="personal-experience">{profile.experience}</p>
          <Link className="text-link" to="/projects">
            Explore my projects <ArrowUpRight aria-hidden="true" size={17} />
          </Link>
        </Reveal>
      </section>

      <section className="about-mission-section personal-philosophy-section">
        <div className="page-container about-mission-grid">
          <Reveal>
            <span className="eyebrow">Design philosophy</span>
            <h2>{profile.philosophy}</h2>
          </Reveal>
          <Reveal delay={0.1}>
            <span className="eyebrow">My approach</span>
            <p>{profile.design_approach}</p>
          </Reveal>
        </div>
      </section>

      <section className="studio-values-section">
        <div className="page-container">
          <div className="section-heading section-heading-centered">
            <span className="eyebrow">Skills and specializations</span>
            <h2>Areas of focus</h2>
          </div>
          {profile.skills.length ? (
            <ul className="personal-skills-list">
              {profile.skills.map((skill) => <li key={skill}>{skill}</li>)}
            </ul>
          ) : (
            <p className="personal-placeholder-note">
              Add your skills and specializations from My Profile in the admin area.
            </p>
          )}
        </div>
      </section>

      <section className="about-cta page-container">
        <span className="eyebrow">A personal working partnership</span>
        <h2>Let’s talk about the space you have in mind.</h2>
        <Link className="button button-dark" to="/contact">
          Contact me <ArrowUpRight aria-hidden="true" size={17} />
        </Link>
      </section>
    </main>
  );
}
