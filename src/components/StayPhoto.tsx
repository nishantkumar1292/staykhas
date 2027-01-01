import type { PropertyPhoto } from "@/types/stay";

export function StayPhoto({ photo, className = "", priority, decorative = false }: {
  photo: PropertyPhoto;
  className?: string;
  priority?: boolean;
  decorative?: boolean;
}) {
  return (
    <img key={photo.url} width={1600} height={900}
      src={photo.url} alt={decorative ? "" : photo.alt}
      className={`stay-photo ${className}`}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"} decoding="async"
      onError={event => { event.currentTarget.style.visibility = "hidden"; }} />
  );
}
