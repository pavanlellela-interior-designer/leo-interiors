import { ArrowUpRight, Camera, Mail, MapPin, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { useStudioProfile } from "./StudioProfileContext";

export function SiteFooter() {
  const { profile } = useStudioProfile();
  const whatsappNumber = profile.whatsapp.replace(/\D/g, "");
  const validWhatsapp = whatsappNumber.length >= 10;

  return (
    <footer className="studio-footer">
      <div className="page-container">
        <div className="footer-cta">
          <div>
            <span className="eyebrow">A considered beginning</span>
            <h2>Have a space in mind?</h2>
          </div>
          <Link className="footer-cta-link" to="/contact">
            Contact Pavan <ArrowUpRight aria-hidden="true" size={18} />
          </Link>
        </div>

        <div className="footer-main">
          <div className="footer-brand-block">
            <Link className="studio-brand footer-brand" to="/">
              <Logo className="studio-brand-mark" />
              <span className="studio-brand-copy">
                <strong>{profile.brand_name}</strong>
                <small>{profile.owner_name}</small>
              </span>
            </Link>
            <p>{profile.tagline}</p>
          </div>
          <div className="footer-column">
            <span className="footer-label">Explore</span>
            <Link to="/about">About me</Link>
            <Link to="/services">My services</Link>
            <Link to="/projects">My portfolio</Link>
          </div>
          <div className="footer-column">
            <span className="footer-label">Get in touch</span>
            <span>
              <MapPin size={15} aria-hidden="true" />
              {profile.location || "Location to be added"}
            </span>
            {profile.email ? (
              <a href={`mailto:${profile.email}`}>
                <Mail size={15} aria-hidden="true" /> {profile.email}
              </a>
            ) : (
              <span><Mail size={15} aria-hidden="true" /> Email to be added</span>
            )}
            {profile.phone ? (
              <a href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}>
                <Phone size={15} aria-hidden="true" /> {profile.phone}
              </a>
            ) : (
              <span><Phone size={15} aria-hidden="true" /> Phone to be added</span>
            )}
            {validWhatsapp ? (
              <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">
                <ArrowUpRight size={15} aria-hidden="true" /> WhatsApp
              </a>
            ) : (
              <Link to="/contact#project-enquiry">
                <ArrowUpRight size={15} aria-hidden="true" /> Send an enquiry
              </Link>
            )}
            {profile.instagram_url && (
              <a href={profile.instagram_url} target="_blank" rel="noreferrer">
                <Camera size={15} aria-hidden="true" /> Instagram
              </a>
            )}
            {profile.linkedin_url && (
              <a href={profile.linkedin_url} target="_blank" rel="noreferrer">
                <ArrowUpRight size={15} aria-hidden="true" /> LinkedIn
              </a>
            )}
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {profile.brand_name}</span>
          <span>Created by {profile.owner_name}.</span>
          <span>Thoughtfully Designed. Beautifully Lived.</span>
          <Link to="/#top">Back to the beginning ↑</Link>
        </div>
      </div>
    </footer>
  );
}
