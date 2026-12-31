import logoImage from "../assets/images/leo_logo.jpeg";

interface LogoProps {
  className: string;
}

export function Logo({ className }: LogoProps) {
  return <img className={className} src={logoImage} alt="" aria-hidden="true" />;
}
