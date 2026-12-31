import mimetypes
import shutil
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.database import SessionLocal
from backend.app.main import initialize_database
from backend.app.models import PortfolioProject, PortfolioProjectImage, StudioService
from backend.sample_content import (
    SAMPLE_IMAGE_PATHS,
    SAMPLE_PROJECTS,
    SAMPLE_SERVICE_IMAGES,
)

PROJECT_ROOT = Path(__file__).resolve().parents[1]
PUBLIC_ROOT = PROJECT_ROOT / "frontend" / "public"


def _image_source(file_name: str) -> Path:
    public_path = SAMPLE_IMAGE_PATHS.get(
        file_name,
        f"/images/sample-portfolio/{file_name}",
    )
    return PUBLIC_ROOT.joinpath(*public_path.lstrip("/").split("/"))


def _seed(db: Session) -> tuple[int, int, int]:
    image_names = {
        image_name
        for project in SAMPLE_PROJECTS
        for image_name in project["images"]
    }
    image_names.update(SAMPLE_SERVICE_IMAGES.values())
    missing = [name for name in sorted(image_names) if not _image_source(name).is_file()]
    if missing:
        raise FileNotFoundError(f"Sample image assets are missing: {', '.join(missing)}")

    upload_root = Path(get_settings().upload_directory).resolve()
    upload_root.mkdir(parents=True, exist_ok=True)

    projects_created = 0
    images_created = 0
    for order, entry in enumerate(SAMPLE_PROJECTS, start=1):
        project = db.scalar(
            select(PortfolioProject).where(PortfolioProject.slug == entry["slug"])
        )
        if project is None:
            project = PortfolioProject(
                slug=entry["slug"],
                title=entry["title"],
                category=entry["category"],
                location=entry["location"],
                design_style=entry["design_style"],
                completion_year=None,
                area=entry["area"],
                duration=entry["duration"],
                description=entry["description"],
                design_concept=entry["design_concept"],
                materials=entry["materials"],
                is_featured=order <= 6,
                is_published=True,
                display_order=order,
            )
            db.add(project)
            db.flush()
            projects_created += 1

        for display_order, file_name in enumerate(entry["images"]):
            image = db.scalar(
                select(PortfolioProjectImage).where(
                    PortfolioProjectImage.project_id == project.id,
                    PortfolioProjectImage.file_name == file_name,
                )
            )
            source = _image_source(file_name)
            if image is not None:
                stored_image = upload_root / image.storage_name
                if not stored_image.exists():
                    shutil.copyfile(source, stored_image)
                continue

            storage_name = f"sample-content-{file_name}"
            destination = upload_root / storage_name
            if not destination.exists():
                shutil.copyfile(source, destination)
            content_type = mimetypes.guess_type(file_name)[0]
            if content_type not in {"image/jpeg", "image/png"}:
                raise ValueError(f"Unsupported sample image type for {file_name}.")
            db.add(
                PortfolioProjectImage(
                    project_id=project.id,
                    file_name=file_name,
                    storage_name=storage_name,
                    content_type=content_type,
                    size_bytes=destination.stat().st_size,
                    display_order=display_order,
                )
            )
            images_created += 1

    services_updated = 0
    for service in db.scalars(select(StudioService)).all():
        file_name = SAMPLE_SERVICE_IMAGES.get(service.title)
        if file_name and not service.image_url:
            service.image_url = SAMPLE_IMAGE_PATHS.get(
                file_name,
                f"/images/sample-portfolio/{file_name}",
            )
            services_updated += 1

    return projects_created, images_created, services_updated


def main() -> None:
    initialize_database()
    with SessionLocal.begin() as db:
        projects_created, images_created, services_updated = _seed(db)
    print(
        f"Created {projects_created} sample projects and {images_created} sample images; "
        f"added images to {services_updated} services."
    )


if __name__ == "__main__":
    main()
