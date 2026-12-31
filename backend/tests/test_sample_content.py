from pathlib import Path
from types import SimpleNamespace

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from backend import seed_sample_content
from backend.app.database import Base
from backend.app.models import PortfolioProject, PortfolioProjectImage, StudioService


def test_sample_content_seeding_is_idempotent_and_preserves_service_images(tmp_path, monkeypatch):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'sample-content.db'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    uploads = tmp_path / "uploads"
    monkeypatch.setattr(
        seed_sample_content,
        "get_settings",
        lambda: SimpleNamespace(upload_directory=str(uploads)),
    )

    with sessions.begin() as db:
        db.add_all(
            [
                StudioService(title="Residential Interior Design"),
                StudioService(title="Luxury Home Interiors", image_url="/custom/service.jpg"),
            ]
        )

    with sessions.begin() as db:
        result = seed_sample_content._seed(db)
    assert result == (15, 29, 1)

    with sessions.begin() as db:
        assert db.scalar(select(func.count()).select_from(PortfolioProject)) == 15
        assert db.scalar(select(func.count()).select_from(PortfolioProjectImage)) == 29
        image_names = db.scalars(select(PortfolioProjectImage.file_name)).all()
        assert len(image_names) == len(set(image_names))
        courtyard = db.scalar(
            select(PortfolioProject).where(PortfolioProject.slug == "sample-courtyard-apartment")
        )
        bedroom = db.scalar(
            select(PortfolioProject).where(PortfolioProject.slug == "sample-quiet-bedroom")
        )
        ceiling = db.scalar(
            select(PortfolioProject).where(PortfolioProject.slug == "sample-ceiling-design")
        )
        assert courtyard is not None
        assert sorted(courtyard.images, key=lambda image: image.display_order)[0].file_name == "sample-living-room.png"
        assert bedroom is not None
        assert sorted(bedroom.images, key=lambda image: image.display_order)[0].file_name == "sample-bedroom.png"
        assert ceiling is not None
        assert ceiling.category == "Ceiling"
        assert ceiling.description == ceiling.design_concept == ceiling.materials == ""
        assert [image.file_name for image in ceiling.images] == ["sample-ceiling.png"]
        assert db.scalar(
            select(StudioService.image_url).where(StudioService.title == "Residential Interior Design")
        ) == "/images/sample-portfolio/sample-05-cover.jpg"
        assert db.scalar(
            select(StudioService.image_url).where(StudioService.title == "Luxury Home Interiors")
        ) == "/custom/service.jpg"

        missing_uploads = [
            Path(seed_sample_content.get_settings().upload_directory) / image.storage_name
            for image in db.scalars(select(PortfolioProjectImage)).all()
            if not (Path(seed_sample_content.get_settings().upload_directory) / image.storage_name).is_file()
        ]
        assert not missing_uploads

        assert seed_sample_content._seed(db) == (0, 0, 0)

    engine.dispose()
