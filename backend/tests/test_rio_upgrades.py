import io
from datetime import date, datetime
import openpyxl
from fastapi.testclient import TestClient

from main import app
from app.database import get_db
from app.models import AlumniProfile, ReferralPost
from app.core.security import create_access_token


def _make_fresh_client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def _build_reva_multisheet_xlsx() -> bytes:
    wb = openpyxl.Workbook()

    # Sheet 1: AIML with merged title banner rows 1-4 and header on row 5
    ws1 = wb.active
    ws1.title = "AIML"
    ws1.append(["REVA UNIVERSITY - SCHOOL OF COMPUTER SCIENCE & ENGINEERING"])
    ws1.append(["2026 Final Year Students Placement & Alumni Cell Master Sheet"])
    ws1.append([])
    ws1.append([])
    ws1.append([
        "SRN",
        "Name",
        "Section",
        "REVA Mail Id",
        "Personal Email-id",
        "Contact No",
        "Date of Birth [dd/mm/yyyy]",
        "Placement Details (Name of the Company, Package offered)",
        "Package (LPA)",
        "Permanent Address",
    ])
    ws1.append([
        "R22EA001",
        "Aarav Kulkarni",
        "A",
        "R22EA001@reva.edu.in",
        "aarav.kulkarni@gmail.com",
        9876543210.0,
        "15/08/2004",
        "Walmart",
        18.5,
        "No 12, Kattigenahalli, Yelahanka, Bangalore 560064",
    ])
    ws1.append([
        "R22EA002",
        "Meera Nair",
        "B",
        "R22EA002@reva.edu.in",
        "meera.nair@gmail.com",
        "9845011223",
        datetime(2004, 3, 22),
        "Stellantis",
        None,  # Company with NaN package
        "45 MG Road, Mysuru, Karnataka 570001",
    ])

    # Sheet 2: AI&DS with header variant "REVA Email-id" and unplaced row
    ws2 = wb.create_sheet(title="AI&DS")
    ws2.append(["REVA UNIVERSITY - AI&DS"])
    ws2.append([
        "SRN",
        "Name",
        "Section",
        "REVA Email-id",
        "Personal Email-id",
        "Contact No",
        "Date of Birth [dd/mm/yyyy]",
        "Placement Details (Name of the Company, Package offered)",
        "Package (LPA)",
        "Permanent Address",
    ])
    ws2.append([
        "R22ED010",
        "Vikram Shetty",
        "C",
        "r22ed010@reva.edu.in",
        "vikram.shetty@gmail.com",
        9900112233.0,
        "2004-11-05",
        "Capgemini",
        "7.5 LPA",
        "HSR Layout Sector 2, Bengaluru, Karnataka",
    ])
    ws2.append([
        "R22ED011",
        "Ananya Deshpande",
        "A",
        "r22ed011@reva.edu.in",
        "ananya.d@gmail.com",
        None,
        "10/01/2005",
        None,
        "Not Disclosed",
        "Vidyanagar, Hubballi, Karnataka 580021",
    ])

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_multisheet_excel_import_and_smart_upsert(client, db_session):
    xlsx_bytes = _build_reva_multisheet_xlsx()

    preview_res = client.post(
        "/api/admin/importer/preview",
        files={"file": ("2026 Final Year Students Data (AIML, AI&DS).xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert preview_res.status_code == 200, preview_res.text
    pdata = preview_res.json()
    assert pdata["sheets_processed"] == ["AIML", "AI&DS"]
    assert pdata["valid_rows"] == 4
    assert pdata["invalid_rows"] == 0

    imp_res = client.post(
        "/api/admin/importer/import",
        json={"file_id": pdata["file_id"], "mapping": pdata["suggested_mapping"]},
    )
    assert imp_res.status_code == 200, imp_res.text
    idata = imp_res.json()
    assert idata["sheets_processed"] == ["AIML", "AI&DS"]
    assert idata["inserted_count"] == 4
    assert idata["updated_count"] == 0

    aarav = db_session.query(AlumniProfile).filter_by(srn="R22EA001").first()
    assert aarav is not None
    assert aarav.program == "AIML"
    assert aarav.section == "A"
    assert aarav.batch_year == 2026
    assert aarav.contact_no == "9876543210"
    assert aarav.dob == date(2004, 8, 15)
    assert aarav.company == "Walmart"
    assert aarav.package_lpa == 18.5
    assert aarav.city == "Bengaluru"

    meera = db_session.query(AlumniProfile).filter_by(srn="R22EA002").first()
    assert meera.company == "Stellantis"
    assert meera.package_lpa is None
    assert meera.city == "Mysuru"
    assert meera.dob == date(2004, 3, 22)

    vikram = db_session.query(AlumniProfile).filter_by(srn="R22ED010").first()
    assert vikram.program == "AI&DS"
    assert vikram.company == "Capgemini"
    assert vikram.package_lpa == 7.5
    assert vikram.city == "Bengaluru"

    ananya = db_session.query(AlumniProfile).filter_by(srn="R22ED011").first()
    assert ananya.company is None
    assert ananya.package_lpa is None
    assert ananya.city == "Hubballi"

    # Simulate Aarav claiming & customizing bio + privacy settings, then re-running import upsert
    aarav.is_claimed = True
    aarav.bio = "Custom user bio preserved"
    aarav.linkedin_url = "https://www.linkedin.com/in/aarav-k"
    aarav.show_package = True
    db_session.commit()

    preview_res_2 = client.post(
        "/api/admin/importer/preview",
        files={"file": ("2026_update.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert preview_res_2.status_code == 200
    assert preview_res_2.json()["update_rows"] == 4

    imp_res_2 = client.post(
        "/api/admin/importer/import",
        json={"file_id": preview_res_2.json()["file_id"]},
    )
    assert imp_res_2.status_code == 200
    assert imp_res_2.json()["updated_count"] == 4

    db_session.refresh(aarav)
    assert aarav.is_claimed is True
    assert aarav.bio == "Custom user bio preserved"
    assert aarav.linkedin_url == "https://www.linkedin.com/in/aarav-k"
    assert aarav.show_package is True


def test_tiered_privacy_and_directory_filters(db_session):
    old_overrides = app.dependency_overrides.copy()
    try:
        with _make_fresh_client(db_session) as fresh_client:
            # 1. Public unauthenticated view: ZERO PII, conditional package_lpa/city
            aarav = db_session.query(AlumniProfile).filter_by(srn="R22EA001").first()
            vikram = db_session.query(AlumniProfile).filter_by(srn="R22ED010").first()
            vikram.show_package = False
            vikram.show_city = False
            db_session.commit()

            pub_aarav = fresh_client.get(f"/api/alumni/{aarav.id}").json()
            for pii_field in ("contact_no", "dob", "personal_email", "reva_email", "permanent_address", "email", "phone"):
                assert pii_field not in pub_aarav
            assert pub_aarav["package_lpa"] == 18.5  # show_package == True
            assert pub_aarav["city"] == "Bengaluru"  # show_city == True

            pub_vikram = fresh_client.get(f"/api/alumni/{vikram.id}").json()
            assert pub_vikram["package_lpa"] is None  # show_package == False
            assert pub_vikram["city"] is None  # show_city == False

            # 2. Authenticated peer view
            aarav_token = create_access_token(subject=f"alumni:{aarav.id}")
            auth_vikram = fresh_client.get(
                f"/api/alumni/{vikram.id}",
                headers={"Authorization": f"Bearer {aarav_token}"},
            ).json()
            assert auth_vikram["reva_email"] == "r22ed010@reva.edu.in"
            assert auth_vikram["personal_email"] is None  # show_personal_email == False
            assert "contact_no" not in auth_vikram

            # 3. Private self view
            self_aarav = fresh_client.get(
                f"/api/alumni/{aarav.id}",
                headers={"Authorization": f"Bearer {aarav_token}"},
            ).json()
            assert self_aarav["contact_no"] == "9876543210"
            assert self_aarav["personal_email"] == "aarav.kulkarni@gmail.com"
            assert self_aarav["dob"] == "2004-08-15"

            # 4. Directory filters: company, program, section, search
            walmart_res = fresh_client.get("/api/alumni/?company=Walmart").json()
            assert walmart_res["total"] >= 1
            assert all(item["company"] == "Walmart" for item in walmart_res["items"])

            aids_sec_c = fresh_client.get("/api/alumni/?program=AI%26DS&section=C").json()
            assert aids_sec_c["total"] == 1
            assert aids_sec_c["items"][0]["srn"] == "R22ED010"
    finally:
        app.dependency_overrides = old_overrides


def test_otp_claim_flow_and_placement_stats_and_referrals(db_session, capsys):
    old_overrides = app.dependency_overrides.copy()
    try:
        with _make_fresh_client(db_session) as fresh_client:
            meera = db_session.query(AlumniProfile).filter_by(srn="R22EA002").first()
            assert meera.is_claimed is False

            # Unclaimed login must be rejected
            login_reject = fresh_client.post(
                "/api/auth/alumni/login",
                json={"identifier": "R22EA002", "password": "SomePassword123"},
            )
            assert login_reject.status_code == 403

            # Wrong DOB must fail
            bad_dob = fresh_client.post(
                "/api/auth/claim/initiate",
                json={"srn": "R22EA002", "dob": "1999-01-01"},
            )
            assert bad_dob.status_code == 401

            # Correct SRN + DOB generates OTP & masks email
            init_ok = fresh_client.post(
                "/api/auth/claim/initiate",
                json={"srn": "R22EA002", "dob": "2004-03-22"},
            )
            assert init_ok.status_code == 200
            init_data = init_ok.json()
            assert init_data["masked_email"] == "me******@gmail.com"
            assert init_data["dev_hint"] is True

            # Capture console dev OTP
            captured = capsys.readouterr().out
            import re
            m = re.search(r"Claim OTP for SRN R22EA002.*?: (\d{6})", captured)
            assert m is not None
            otp = m.group(1)

            # Verify OTP + set password
            verify_ok = fresh_client.post(
                "/api/auth/claim/verify",
                json={"srn": "R22EA002", "otp": otp, "password": "MeeraSecurePassword!"},
            )
            assert verify_ok.status_code == 200
            vdata = verify_ok.json()
            assert "access_token" in vdata
            meera_token = vdata["access_token"]

            db_session.refresh(meera)
            assert meera.is_claimed is True

            # Update Meera's profile with mentorship topics & GitHub
            upd = fresh_client.put(
                f"/api/alumni/{meera.id}/profile",
                headers={"Authorization": f"Bearer {meera_token}"},
                json={
                    "job_role": "Connected Vehicle Engineer",
                    "github_url": "https://github.com/meera-nair",
                    "open_to_mentor": True,
                    "mentorship_topics": ["AI/ML", "Placements"],
                    "show_personal_email": True,
                },
            )
            assert upd.status_code == 200
            assert upd.json()["open_to_mentor"] is True
            assert upd.json()["mentorship_topics"] == ["AI/ML", "Placements"]

            # Mentor topic filter
            mentor_filter = fresh_client.get("/api/alumni/?open_to_mentor=true&topic=AI/ML").json()
            assert any(item["srn"] == "R22EA002" for item in mentor_filter["items"])

            # Placement Analytics endpoint
            stats = fresh_client.get("/api/stats/placements").json()
            assert stats["total_alumni"] >= 4
            assert stats["total_placed"] >= 3
            assert stats["highest_lpa"] >= 18.5
            assert any(c["company"] == "Walmart" for c in stats["top_companies"])

            # Referrals CRUD
            ref_create = fresh_client.post(
                "/api/referrals/",
                headers={"Authorization": f"Bearer {meera_token}"},
                json={
                    "company": "Stellantis",
                    "role_title": "Automotive Software Intern",
                    "job_type": "Internship",
                    "apply_link_or_email": "meera.nair@gmail.com",
                    "description": "6-month internship for final year AIML/CSE students.",
                },
            )
            assert ref_create.status_code == 201
            ref_id = ref_create.json()["id"]

            ref_list = fresh_client.get("/api/referrals/?company=Stellantis").json()
            assert ref_list["total"] == 1
            assert ref_list["items"][0]["alumni_srn"] == "R22EA002"

            ref_del = fresh_client.delete(
                f"/api/referrals/{ref_id}",
                headers={"Authorization": f"Bearer {meera_token}"},
            )
            assert ref_del.status_code == 204
    finally:
        app.dependency_overrides = old_overrides


def test_cms_portal_seed_and_admin_crud(db_session):
    """Verify institutional CMS seeding, public read access, and admin CRUD controls."""
    from fastapi.testclient import TestClient
    from main import app
    from app.database import get_db
    from app.models import AdministrativeUser
    from app.core.security import get_password_hash, create_access_token

    admin = AdministrativeUser(
        username="cms_admin",
        email="cms_admin@reva.edu.in",
        password_hash=get_password_hash("AdminPass123!"),
        role="admin",
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    admin_token = create_access_token(subject=f"admin:{admin.id}")

    old_overrides = dict(app.dependency_overrides)
    app.dependency_overrides[get_db] = lambda: db_session
    try:
        with TestClient(app) as client:
            # Public GET seeds defaults idempotently
            pub = client.get("/api/cms/portal-data")
            assert pub.status_code == 200
            pdata = pub.json()
            assert "hero" in pdata["sections"]
            assert "about_reva" in pdata["sections"]
            assert "leadership" in pdata["sections"]
            assert "services" in pdata["sections"]
            assert "contact_directory" in pdata["sections"]
            assert len(pdata["events"]) >= 3
            assert len(pdata["conversations"]) >= 3

            # Unauthenticated admin write fails
            unauth = client.put(
                "/api/admin/cms/sections/hero",
                json={"title": "Blocked", "content_json": {}},
            )
            assert unauth.status_code == 401

            # Admin section upsert
            headers = {"Authorization": f"Bearer {admin_token}"}
            upd = client.put(
                "/api/admin/cms/sections/hero",
                headers=headers,
                json={"title": "Updated REVA Hero", "content_json": {"headline": "Custom REVA Headline"}},
            )
            assert upd.status_code == 200
            assert upd.json()["content_json"]["headline"] == "Custom REVA Headline"

            # Admin event create + delete
            ev_res = client.post(
                "/api/admin/cms/events",
                headers=headers,
                json={
                    "title": "Annual Alumni Meet 2026",
                    "event_date": "2026-08-15",
                    "category": "Reunion",
                    "summary": "Flagship homecoming at Rukmini Knowledge Park.",
                    "is_published": True,
                },
            )
            assert ev_res.status_code == 201
            ev_id = ev_res.json()["id"]
            assert client.delete(f"/api/admin/cms/events/{ev_id}", headers=headers).status_code == 204
    finally:
        app.dependency_overrides = old_overrides


def test_github_linkedin_enrichment_and_public_privacy(db_session):
    """Verify enrichment helpers preserve privacy on AlumniPublicOut and extract skills/languages."""
    from starlette.requests import Request
    from app.models import AlumniProfile
    from app.schemas.alumni import AlumniPublicOut
    from app.services.profile_enrichment import (
        extract_github_username,
        sync_github_to_profile,
        normalize_linkedin_url,
        parse_linkedin_text,
        sync_linkedin_to_profile,
    )

    assert extract_github_username("https://github.com/rajkumarmath") == "rajkumarmath"
    assert extract_github_username("@rajkumarmath") == "rajkumarmath"
    assert normalize_linkedin_url("https://linkedin.com/in/kiran-desai/") == "https://www.linkedin.com/in/kiran-desai"

    prof = AlumniProfile(
        srn="R22EH099",
        name="Kiran Desai",
        first_name="Kiran",
        last_name="Desai",
        email="kiran@reva.edu.in",
        reva_email="kiran@reva.edu.in",
        personal_email="kiran@gmail.com",
        contact_no="9998887776",
        dob=None,
        program="AIML",
        section="B",
        batch_year=2026,
    )
    db_session.add(prof)
    db_session.commit()
    db_session.refresh(prof)

    sync_github_to_profile(
        prof,
        {
            "github_username": "kirandesai",
            "github_url": "https://github.com/kirandesai",
            "github_avatar_url": "https://avatars.githubusercontent.com/u/1?v=4",
            "github_bio": "Building FastAPI and React systems",
            "company": "Stellantis",
            "city": "Bengaluru",
            "github_repos_count": 18,
            "github_followers": 42,
            "github_top_languages": ["Python", "TypeScript", "SQL"],
        },
        overwrite_existing=False,
    )

    parsed_li = parse_linkedin_text(
        "ML Engineer at Walmart Global Tech\nWorked on Python, React, FastAPI, PostgreSQL and Machine Learning."
    )
    assert parsed_li["job_role"] == "ML Engineer"
    assert parsed_li["company"] == "Walmart Global Tech"
    assert "Python" in parsed_li["linkedin_skills"]

    sync_linkedin_to_profile(
        prof,
        {"linkedin_url": "https://www.linkedin.com/in/kiran-desai", **parsed_li},
        overwrite_existing=True,
    )
    db_session.commit()
    db_session.refresh(prof)

    pub = AlumniPublicOut.model_validate(prof).model_dump()
    assert prof.avatar_url is None
    assert prof.github_avatar_url is None
    assert pub["srn"] == "R22EH099"
    assert pub["github_username"] == "kirandesai"
    assert pub["github_repos_count"] == 18
    assert pub["github_top_languages"] == ["Python", "TypeScript", "SQL"]
    assert pub["linkedin_headline"] == "ML Engineer at Walmart Global Tech"
    assert "github_avatar_url" not in pub
    assert pub["avatar_url"] is None
    assert "contact_no" not in pub
    assert "personal_email" not in pub
    assert "reva_email" not in pub
    assert "dob" not in pub

    # Even if a legacy GitHub avatar URL existed in avatar_url, AlumniPublicOut strips it
    prof.avatar_url = "https://avatars.githubusercontent.com/u/1?v=4"
    pub_stripped = AlumniPublicOut.model_validate(prof).model_dump()
    assert pub_stripped["avatar_url"] is None


def test_linkedin_search_index_enrichment(monkeypatch):
    """Verify Layer 1 DuckDuckGo/Bing fallback parses role, company, city, and Gmail from public snippets."""
    from app.services import profile_enrichment as pe

    class FakeResp:
        def __init__(self, status_code: int, text: str):
            self.status_code = status_code
            self.text = text

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, **kwargs):
            if "bing.com/search" in url:
                return FakeResp(
                    200,
                    '<li class="b_algo"><h2><a href="https://in.linkedin.com/in/meghana-ullas">'
                    "Meghana U - Software Engineer - METTLER TOLEDO | LinkedIn</a></h2>"
                    "<p>Location: Bengaluru, Karnataka. Building FastAPI and React services. meghana.ullas@gmail.com</p></li>",
                )
            return FakeResp(200, "<html></html>")

    monkeypatch.setattr(pe.httpx, "AsyncClient", FakeClient)
    coro = pe.fetch_linkedin_profile("https://www.linkedin.com/in/meghana-ullas")
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        data = stop.value
    assert data["status"] == "ok"
    assert data["job_role"] == "Software Engineer"
    assert data["company"] == "METTLER TOLEDO"
    assert data["city"] == "Bengaluru"
    assert data["extracted_gmail"] == "meghana.ullas@gmail.com"


def test_brevo_otp_email_delivery_and_fallback(monkeypatch, capsys):
    """Verify Brevo HTTPS API OTP delivery, error fallback logging, and dev_hint toggle."""
    from types import SimpleNamespace
    from app.api.endpoints import auth as auth_ep

    captured_calls = []

    def fake_post_ok(url, headers=None, json=None, timeout=None):
        captured_calls.append({"url": url, "headers": headers, "json": json, "timeout": timeout})
        return SimpleNamespace(status_code=201, text='{"messageId":"abc"}')

    monkeypatch.setattr(auth_ep.settings, "BREVO_API_KEY", "xkeysib-test-key")
    monkeypatch.setattr(auth_ep.settings, "SMTP_FROM_EMAIL", "alumni@reva.edu.in")
    monkeypatch.setattr(auth_ep.httpx, "post", fake_post_ok)

    sent = auth_ep._send_otp_email("student@gmail.com", "R22EA001", "123456", purpose="claim")
    assert sent is True
    assert len(captured_calls) == 1
    call = captured_calls[0]
    assert call["url"] == "https://api.brevo.com/v3/smtp/email"
    assert call["headers"]["api-key"] == "xkeysib-test-key"
    assert call["json"]["sender"]["email"] == "alumni@reva.edu.in"
    assert call["json"]["to"] == [{"email": "student@gmail.com"}]
    assert "123456" in call["json"]["htmlContent"]
    assert call["timeout"] == 10.0

    # Status >= 400 triggers fallback logger cleanly
    def fake_post_err(url, headers=None, json=None, timeout=None):
        return SimpleNamespace(status_code=401, text="Unauthorized")

    monkeypatch.setattr(auth_ep.httpx, "post", fake_post_err)
    sent_err = auth_ep._send_otp_email("student@gmail.com", "R22EA001", "654321", purpose="reset")
    assert sent_err is False
    out = capsys.readouterr().out
    assert "[OTP EMAIL FALLBACK]" in out
    assert "654321" in out


def test_outlook_otp_selection_contact_gmail_and_avatar_visibility(db_session):
    """Verify @gmail.com priority over @reva.edu.in/Outlook, contact_gmail gating, and null avatar visibility."""
    from starlette.requests import Request
    from app.models import AlumniProfile
    from app.schemas.alumni import AlumniPublicOut, AlumniAuthenticatedOut
    from app.api.endpoints.auth import _select_otp_email
    from app.services.profile_enrichment import parse_linkedin_text, sync_linkedin_to_profile

    alumnus = AlumniProfile(
        srn="R22EA088",
        first_name="Asha",
        last_name="Rao",
        email="r22ea088@reva.edu.in",
        reva_email="r22ea088@reva.edu.in",
        personal_email="asharao.dev@gmail.com",
        show_personal_email=False,
        program="AIML",
        section="A",
        batch_year=2026,
    )
    db_session.add(alumnus)
    db_session.commit()
    db_session.refresh(alumnus)

    # Prioritizes Gmail over REVA / Outlook
    assert _select_otp_email(alumnus) == "asharao.dev@gmail.com"

    # Public schema hides contact_gmail when show_personal_email is False, and returns avatar_url=None
    pub_hidden = AlumniPublicOut.model_validate(alumnus).model_dump()
    assert pub_hidden["contact_gmail"] is None
    assert pub_hidden["avatar_url"] is None
    assert "personal_email" not in pub_hidden

    # When claimed and show_personal_email is True, public exposes contact_gmail (still not personal_email key)
    alumnus.is_claimed = True
    alumnus.show_personal_email = True
    alumnus.personal_email = None
    parsed = parse_linkedin_text("Software Engineer at Capgemini | Python | Reach me at asha.work@gmail.com")
    assert parsed["extracted_gmail"] == "asha.work@gmail.com"
    sync_linkedin_to_profile(alumnus, {"linkedin_url": "https://www.linkedin.com/in/asha-rao", **parsed})
    db_session.commit()
    db_session.refresh(alumnus)

    pub_shown = AlumniPublicOut.model_validate(alumnus).model_dump()
    assert pub_shown["contact_gmail"] == "asha.work@gmail.com"
    assert "personal_email" not in pub_shown

    auth_shown = AlumniAuthenticatedOut.model_validate(alumnus).model_dump()
    assert auth_shown["personal_email"] == "asha.work@gmail.com"
    assert auth_shown["contact_gmail"] == "asha.work@gmail.com"
    assert auth_shown["contact_email"] == "asha.work@gmail.com"


def test_permanent_claimed_persistence_and_linkedin_index_parsing(db_session):
    """Verify claimed state persistence, contact_email rules, and LinkedIn search index parser."""
    from datetime import date
    from fastapi import BackgroundTasks, HTTPException
    from starlette.requests import Request
    from app.models import AlumniProfile
    from app.core.security import get_password_hash
    from app.schemas.alumni import AlumniPublicOut
    from app.api.endpoints.auth import (
        initiate_alumni_claim,
        verify_alumni_claim,
        ClaimInitiateRequest,
        ClaimVerifyRequest,
    )
    from app.services.profile_enrichment import (
        _parse_linkedin_title_string,
        _extract_city_from_snippet,
    )

    rec = AlumniProfile(
        srn="R23EH072",
        first_name="Meghana",
        last_name="U",
        email="r23eh072@reva.edu.in",
        reva_email="r23eh072@reva.edu.in",
        dob=date(2004, 4, 15),
        program="AIML",
        section="A",
        batch_year=2026,
        is_claimed=False,
        claim_otp_hash=get_password_hash("445566"),
    )
    from datetime import datetime, timedelta, timezone
    rec.claim_otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    db_session.add(rec)
    db_session.commit()
    db_session.refresh(rec)

    # Unclaimed public view hides contact_email
    pub_unclaimed = AlumniPublicOut.model_validate(rec).model_dump()
    assert pub_unclaimed["is_claimed"] is False
    assert pub_unclaimed["contact_email"] is None

    mock_req = Request({"type": "http", "method": "POST", "path": "/api/auth/claim/verify", "headers": [], "client": ("127.0.0.1", 12345)})

    # Verify claim persists permanently & defaults show_personal_email=True
    res = verify_alumni_claim(
        request=mock_req,
        payload=ClaimVerifyRequest(srn="R23EH072", otp="445566", password="StrongPassword1!"),
        background_tasks=BackgroundTasks(),
        db=db_session,
    )
    assert res["is_claimed"] is True
    assert "refresh_token" in res and res["refresh_token"]
    db_session.refresh(rec)
    assert rec.is_claimed is True
    assert rec.show_personal_email is True
    assert rec.claim_otp_hash is None

    # Public view now shows is_claimed=True and contact_email (falls back to reva_email)
    pub_claimed = AlumniPublicOut.model_validate(rec).model_dump()
    assert pub_claimed["is_claimed"] is True
    assert pub_claimed["contact_email"] == "r23eh072@reva.edu.in"
    assert "reva_email" not in pub_claimed
    assert "personal_email" not in pub_claimed

    # Re-claiming claimed SRN raises 400
    reclaim_blocked = False
    try:
        initiate_alumni_claim(
            request=mock_req,
            payload=ClaimInitiateRequest(srn="R23EH072", dob="2004-04-15"),
            background_tasks=BackgroundTasks(),
            db=db_session,
        )
    except HTTPException as exc:
        reclaim_blocked = (exc.status_code == 400 and "already claimed" in exc.detail)
    assert reclaim_blocked

    # LinkedIn title/snippet parser
    parsed_title = _parse_linkedin_title_string("Meghana U - Software Engineer - METTLER TOLEDO | LinkedIn")
    assert parsed_title["name"] == "Meghana U"
    assert parsed_title["job_role"] == "Software Engineer"
    assert parsed_title["company"] == "METTLER TOLEDO"
    assert _extract_city_from_snippet("Bengaluru, Karnataka, India • Software Engineer") == "Bengaluru"


def test_profile_update_empty_nullable_coercion(db_session):
    """Verify AlumniProfileUpdate coerces empty strings for package_lpa/personal_email and saves cleanly."""
    from starlette.requests import Request
    from app.models import AlumniProfile
    from app.schemas.alumni import AlumniProfileUpdate
    from app.api.endpoints.alumni import update_alumni_profile

    mock_req = Request({"type": "http", "method": "PUT", "path": "/api/alumni/1", "headers": [], "client": ("127.0.0.1", 12345)})
    rec = db_session.query(AlumniProfile).filter(AlumniProfile.srn == "R23EH072").first()
    assert rec is not None

    payload = AlumniProfileUpdate(
        company="Walmart Global Tech",
        job_role="Data Engineer",
        package_lpa="",
        city="Bengaluru",
        bio="Building ML pipelines.",
        personal_email="",
        linkedin_url="https://www.linkedin.com/in/meghana-u",
        github_url="https://github.com/meghanau",
        mentorship_topics=["AI/ML", "Placements"],
        open_to_mentor=True,
        show_city=True,
        show_personal_email=False,
        show_package=False,
    )
    assert payload.package_lpa is None
    assert payload.personal_email is None

    updated = update_alumni_profile(
        request=mock_req,
        alumni_id=rec.id,
        data=payload,
        db=db_session,
        auth_user={"role": "alumni", "alumni_id": rec.id},
    )
    assert updated.company == "Walmart Global Tech"
    assert updated.job_role == "Data Engineer"
    assert updated.personal_email is None
    assert updated.open_to_mentor is True
    assert updated.mentorship_topics == ["AI/ML", "Placements"]


def test_alumni_avatar_webp_compression_and_xss_rejection(db_session):
    """Verify Pillow validates binary streams, compresses to <=256px WebP in alumni_avatars, and rejects SVG/XSS."""
    import io
    from PIL import Image
    from fastapi import HTTPException
    from app.models import AlumniProfile, AlumniAvatar
    from app.api.endpoints.alumni import upload_alumni_avatar, delete_alumni_avatar

    class FakeUploadFile:
        def __init__(self, filename: str, payload: bytes):
            self.filename = filename
            self._payload = payload

        async def read(self) -> bytes:
            return self._payload

    rec = db_session.query(AlumniProfile).filter(AlumniProfile.srn == "R23EH072").first()
    assert rec is not None

    # Generate valid 512x512 RGBA PNG
    img_buf = io.BytesIO()
    Image.new("RGBA", (512, 512), (232, 93, 4, 200)).save(img_buf, format="PNG")

    upload = FakeUploadFile("avatar.png", img_buf.getvalue())
    coro = upload_alumni_avatar(
        alumni_id=rec.id,
        file=upload,
        db=db_session,
        auth_user={"role": "alumni", "user": rec},
    )
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        out = stop.value

    assert out.avatar_url is not None
    assert out.avatar_url.startswith("data:image/webp;base64,")
    avatar_row = db_session.query(AlumniAvatar).filter(AlumniAvatar.alumni_id == rec.id).first()
    assert avatar_row is not None
    assert avatar_row.mime_type == "image/webp"
    assert avatar_row.file_size_bytes > 0

    # Verify disguised SVG/HTML payload renamed .jpg raises 400
    bad_upload = FakeUploadFile("evil.jpg", b"<svg onload=alert(1)><script>alert(1)</script></svg>")
    coro_bad = upload_alumni_avatar(
        alumni_id=rec.id,
        file=bad_upload,
        db=db_session,
        auth_user={"role": "alumni", "user": rec},
    )
    rejected = False
    try:
        while True:
            coro_bad.send(None)
    except HTTPException as exc:
        rejected = exc.status_code == 400
    assert rejected

    # Verify >3 MB payload raises 413
    oversized_upload = FakeUploadFile("huge.jpg", b"x" * (3 * 1024 * 1024 + 10))
    coro_huge = upload_alumni_avatar(
        alumni_id=rec.id,
        file=oversized_upload,
        db=db_session,
        auth_user={"role": "alumni", "user": rec},
    )
    too_large = False
    try:
        while True:
            coro_huge.send(None)
    except HTTPException as exc:
        too_large = exc.status_code == 413
    assert too_large

    # Delete removes row and clears profile.avatar_url
    del_out = delete_alumni_avatar(alumni_id=rec.id, db=db_session, auth_user={"role": "alumni", "user": rec})
    assert del_out.avatar_url is None
    assert db_session.query(AlumniAvatar).filter(AlumniAvatar.alumni_id == rec.id).first() is None


def test_ssrf_allowlist_and_schema_hardening():
    """Verify SSRF allowlisting blocks IP/localhost/evil domains and schema enforces lengths/safe schemes."""
    from fastapi import HTTPException
    from pydantic import ValidationError
    from app.services.profile_enrichment import extract_github_username, normalize_linkedin_url, validate_safe_external_url
    from app.schemas.alumni import AlumniProfileUpdate

    for blocked in [
        "http://linkedin.com/in/test",
        "https://127.0.0.1/in/test",
        "https://169.254.169.254/latest/meta-data",
        "https://localhost/in/test",
        "https://evil.example.com/in/test",
    ]:
        hit = False
        try:
            validate_safe_external_url(blocked)
        except HTTPException as exc:
            hit = exc.status_code == 400
        assert hit, f"Failed to block SSRF URL: {blocked}"

    assert extract_github_username("https://github.com/octocat") == "octocat"
    assert normalize_linkedin_url("https://www.linkedin.com/in/octocat") == "https://www.linkedin.com/in/octocat"

    # Reject SVG / javascript avatar_url and overly long bio
    for bad_avatar in ["javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4="]:
        failed = False
        try:
            AlumniProfileUpdate(avatar_url=bad_avatar)
        except ValidationError:
            failed = True
        assert failed

    bio_failed = False
    try:
        AlumniProfileUpdate(bio="x" * 1001)
    except ValidationError:
        bio_failed = True
    assert bio_failed


def test_jwt_lifetimes_and_security_configuration():
    """Verify HS256 JWT lifetimes, prod OpenAPI hiding, CORS allowlist, and rate limiter setup."""
    import main
    import jwt
    from app.core.security import create_access_token, decode_access_token
    from app.core.config import settings

    alumni_tok = create_access_token("alumni:12")
    admin_tok = create_access_token("1")
    alumni_claims = decode_access_token(alumni_tok)
    admin_claims = decode_access_token(admin_tok)
    assert alumni_claims["sub"] == "alumni:12"
    assert admin_claims["sub"] == "1"
    # Alumni TTL ~24h (86400s), Admin TTL ~2h (7200s)
    assert admin_claims["exp"] < alumni_claims["exp"]

    # Verify unsigned 'none' algorithm token is rejected
    none_tok = jwt.encode({"sub": "1"}, "", algorithm="none")
    rejected = False
    try:
        decode_access_token(none_tok)
    except jwt.InvalidTokenError:
        rejected = True
    assert rejected

    if settings.ENVIRONMENT.strip().lower() == "production":
        assert main.app.docs_url is None
        assert main.app.redoc_url is None
        assert main.app.openapi_url is None
    assert hasattr(main.app.state, "limiter")
    assert "*" not in main.trusted_origins
    assert "https://revagrads.vercel.app" in main.trusted_origins


def test_helpdesk_inquiry_lifecycle(db_session):
    """Verify public inquiry submission and admin list/filter/patch/delete lifecycle."""
    from fastapi import BackgroundTasks
    from starlette.requests import Request
    from app.models import AdministrativeUser, HelpdeskInquiry
    from app.schemas.cms import HelpdeskInquiryCreate, HelpdeskInquiryUpdate
    from app.api.endpoints.cms import (
        submit_helpdesk_inquiry,
        list_helpdesk_inquiries_admin,
        update_helpdesk_inquiry_admin,
        delete_helpdesk_inquiry_admin,
    )

    mock_req = Request({"type": "http", "method": "POST", "path": "/api/cms/inquiries", "headers": [], "client": ("127.0.0.1", 12345)})
    admin = db_session.query(AdministrativeUser).first()

    created = submit_helpdesk_inquiry(
        request=mock_req,
        payload=HelpdeskInquiryCreate(
            full_name="Ananya Sharma",
            email="ananya@gmail.com",
            srn="r22ea015",
            topic="Profile Claim & OTP Support",
            message="Please correct my DOB in university records to 2004-06-12.",
        ),
        background_tasks=BackgroundTasks(),
        db=db_session,
    )
    assert created.srn == "R22EA015"
    assert created.status == "open"

    listed_open = list_helpdesk_inquiries_admin(status_filter="open", db=db_session, admin=admin)
    assert listed_open.open_count >= 1
    assert any(item.id == created.id for item in listed_open.items)

    resolved = update_helpdesk_inquiry_admin(
        inquiry_id=created.id,
        payload=HelpdeskInquiryUpdate(status="resolved", admin_notes="Updated DOB in registrar sheet."),
        db=db_session,
        admin=admin,
    )
    assert resolved.status == "resolved"
    assert resolved.admin_notes == "Updated DOB in registrar sheet."

    listed_after = list_helpdesk_inquiries_admin(status_filter="open", db=db_session, admin=admin)
    assert all(item.id != created.id for item in listed_after.items)

    delete_helpdesk_inquiry_admin(inquiry_id=created.id, db=db_session, admin=admin)
    assert db_session.query(HelpdeskInquiry).filter(HelpdeskInquiry.id == created.id).first() is None


def test_analytics_branch_sections_directory_package_sort_and_fast_admin_list(db_session):
    """Verify AIDS/AI&DS section drilldown stats, directory package_desc/min_package sort, and lightweight admin pagination."""
    from app.models import AlumniProfile, AdministrativeUser
    from app.api.endpoints.admin_stats import _compute_placement_stats
    from app.api.endpoints.alumni import list_alumni
    from app.api.endpoints.admin_alumni import list_alumni_admin

    admin = db_session.query(AdministrativeUser).first()
    samples = [
        AlumniProfile(srn="R22EN001", first_name="A", last_name="One", email="a1@reva.edu.in", program="AI&DS", section="A", batch_year=2026, company="Sandisk", package_lpa=15.0, show_package=True),
        AlumniProfile(srn="R22EN002", first_name="B", last_name="Two", email="b2@reva.edu.in", program="AIDS", section="B", batch_year=2026, company="Ivanti", package_lpa=12.0, show_package=True),
        AlumniProfile(srn="R22EN003", first_name="C", last_name="Three", email="c3@reva.edu.in", program="AI&DS", section="C", batch_year=2026, company="Aptean", package_lpa=8.0, show_package=True),
    ]
    for s in samples:
        db_session.add(s)
    db_session.commit()

    stats = _compute_placement_stats(db_session)
    aids_entry = next((p for p in stats["by_program"] if p["program"] == "AI&DS"), None)
    assert aids_entry is not None
    assert [sec["section"] for sec in aids_entry["sections"]] == ["A", "B", "C"]

    sorted_res = list_alumni(page=1, limit=12, sort="package_desc", min_package=15.0, db=db_session, current_user=None)
    assert sorted_res.total >= 1
    assert sorted_res.items[0].srn == "R22EN001"

    aids_dir = list_alumni(page=1, limit=12, program="AIDS", min_package=None, db=db_session, current_user=None)
    aids_srns = {item.srn for item in aids_dir.items}
    assert {"R22EN001", "R22EN002", "R22EN003"}.issubset(aids_srns)

    admin_list = list_alumni_admin(page=1, limit=None, db=db_session, admin=admin)
    assert admin_list.limit == 25
    assert not hasattr(admin_list.items[0], "avatar_url")


def test_rbac_refresh_rotation_reuse_audit_webhook_and_ws(db_session, monkeypatch):
    """Verify RBAC roles, refresh token rotation + reuse detection, audit logs, signed webhooks, and WS auth."""
    import hashlib
    import hmac
    from types import SimpleNamespace
    from fastapi import HTTPException
    from starlette.requests import Request
    from app.models import AuditLog, RefreshToken
    from app.api.deps import require_roles
    from app.api.endpoints.auth import (
        _create_token_pair,
        rotate_refresh_token_endpoint,
        revoke_refresh_token_endpoint,
        RefreshTokenRequest,
        LogoutRequest,
    )
    from app.api.endpoints.notifications import _authenticate_ws_token
    from app.services import webhooks as wh
    from app.core.security import create_access_token

    # 1. Centralized RBAC checker for admin, alumni, student
    admin_checker = require_roles("admin")
    student_checker = require_roles("student")
    assert admin_checker({"role": "admin", "user": object()})["role"] == "admin"
    assert student_checker({"role": "student", "user": object()})["role"] == "student"

    rbac_denied = False
    try:
        admin_checker({"role": "student", "user": object()})
    except HTTPException as exc:
        rbac_denied = exc.status_code == 403
    assert rbac_denied

    # 2. Refresh token rotation & reuse detection + audit log entry
    mock_req = Request({"type": "http", "method": "POST", "path": "/api/auth/refresh", "headers": [], "client": ("127.0.0.1", 12345)})
    acc1, rt1 = _create_token_pair(db_session, user_id="alumni:999", subject="alumni:999")
    db_session.commit()
    assert acc1 and rt1

    rotated = rotate_refresh_token_endpoint(request=mock_req, payload=RefreshTokenRequest(refresh_token=rt1), db=db_session)
    rt2 = rotated["refresh_token"]
    assert rt2 != rt1

    # Reusing revoked rt1 revokes rt2 as well and logs REFRESH_TOKEN_REUSE_DETECTED
    reuse_blocked = False
    try:
        rotate_refresh_token_endpoint(request=mock_req, payload=RefreshTokenRequest(refresh_token=rt1), db=db_session)
    except HTTPException as exc:
        reuse_blocked = exc.status_code == 401 and "reuse detected" in exc.detail.lower()
    assert reuse_blocked

    active_remaining = (
        db_session.query(RefreshToken)
        .filter(RefreshToken.user_id == "alumni:999", RefreshToken.revoked == False)
        .count()
    )
    assert active_remaining == 0

    reuse_log = db_session.query(AuditLog).filter(AuditLog.action == "REFRESH_TOKEN_REUSE_DETECTED").first()
    assert reuse_log is not None
    assert reuse_log.actor_id == "alumni:999"

    # Logout endpoint revokes active token
    _, rt3 = _create_token_pair(db_session, user_id="alumni:999", subject="alumni:999")
    db_session.commit()
    revoke_refresh_token_endpoint(request=mock_req, payload=LogoutRequest(refresh_token=rt3), db=db_session)
    assert (
        db_session.query(RefreshToken)
        .filter(RefreshToken.user_id == "alumni:999", RefreshToken.revoked == False)
        .count()
        == 0
    )

    # 3. Signed HMAC-SHA256 webhook helper
    posted = []

    class FakeWhClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, content=None, headers=None):
            posted.append({"url": url, "content": content, "headers": headers})
            return SimpleNamespace(status_code=200)

    monkeypatch.setattr(wh.settings, "WEBHOOK_URL", "https://hooks.example.com/reva")
    monkeypatch.setattr(wh.settings, "WEBHOOK_SECRET", "super-secret-hmac")
    monkeypatch.setattr(wh.httpx, "AsyncClient", FakeWhClient)

    coro = wh.dispatch_signed_webhook("alumni.claimed", {"srn": "R22EA001"})
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        ok = stop.value
    assert ok is True
    assert len(posted) == 1
    expected_sig = hmac.new(b"super-secret-hmac", posted[0]["content"], hashlib.sha256).hexdigest()
    assert posted[0]["headers"]["X-Webhook-Signature"] == f"sha256={expected_sig}"

    # 4. WebSocket token authentication
    assert _authenticate_ws_token(None) is None
    ws_tok = create_access_token("student:42")
    assert _authenticate_ws_token(ws_tok) == ("student", "student:42")


def test_cache_fts_health_and_invalidation(db_session):
    """Verify TTL cache HIT/MISS/BYPASS headers, automatic invalidation on write, FTS/fallback search, and /health diagnostics."""
    import json as py_json
    from fastapi import Response
    from starlette.requests import Request
    from app.core.cache import app_cache, invalidate_alumni_caches, invalidate_referrals_caches
    from app.models import AlumniProfile, ReferralPost
    from app.schemas.alumni import AlumniProfileUpdate
    from app.api.endpoints.alumni import list_alumni, update_alumni_profile
    from app.api.endpoints.referrals import list_referrals
    from app.api.endpoints.admin_stats import get_public_placement_stats
    import main as app_main

    invalidate_alumni_caches()
    invalidate_referrals_caches()

    alumnus = AlumniProfile(
        srn="R22EA091",
        first_name="Kiran",
        last_name="Patel",
        name="Kiran Patel",
        email="r22ea091@reva.edu.in",
        program="AIML",
        section="A",
        batch_year=2026,
        company="NVIDIA",
        job_role="ML Engineer",
        city="Bengaluru",
        is_claimed=True,
    )
    db_session.add(alumnus)
    db_session.flush()

    referral = ReferralPost(
        alumni_id=alumnus.id,
        company="NVIDIA",
        role_title="Deep Learning Intern",
        job_type="Internship",
        apply_link_or_email="careers@nvidia.com",
        description="PyTorch CUDA inference internship for 2026 batch.",
        is_active=True,
    )
    db_session.add(referral)
    db_session.commit()
    db_session.refresh(alumnus)

    # 1. Public directory cache MISS -> HIT, plus authenticated BYPASS
    r1 = Response()
    res1 = list_alumni(page=1, limit=12, response=r1, db=db_session, current_user=None)
    assert r1.headers.get("X-Cache") == "MISS"
    assert res1.total >= 1

    r2 = Response()
    res2 = list_alumni(page=1, limit=12, response=r2, db=db_session, current_user=None)
    assert r2.headers.get("X-Cache") == "HIT"
    assert res2.total == res1.total

    r_auth = Response()
    list_alumni(page=1, limit=12, response=r_auth, db=db_session, current_user={"role": "student", "user": object()})
    assert r_auth.headers.get("X-Cache") == "BYPASS"

    # Search fallback returns NVIDIA graduate cleanly on SQLite and short/full terms
    r_search = Response()
    searched = list_alumni(page=1, limit=12, search="NVIDIA", response=r_search, db=db_session, current_user=None)
    assert searched.total == 1
    assert searched.items[0].srn == "R22EA091"

    # 2. Placement stats cache MISS -> HIT
    s1 = Response()
    stats1 = get_public_placement_stats(response=s1, db=db_session)
    assert s1.headers.get("X-Cache") == "MISS"
    assert stats1["total_alumni"] >= 1

    s2 = Response()
    get_public_placement_stats(response=s2, db=db_session)
    assert s2.headers.get("X-Cache") == "HIT"

    # 3. Profile update invalidates directory & analytics caches automatically
    mock_req = Request({"type": "http", "method": "PUT", "path": f"/api/alumni/{alumnus.id}", "headers": [], "client": ("127.0.0.1", 12345)})
    update_alumni_profile(
        request=mock_req,
        alumni_id=alumnus.id,
        data=AlumniProfileUpdate(bio="Building GPU inference pipelines."),
        db=db_session,
        auth_user={"role": "alumni", "alumni_id": alumnus.id},
    )

    r3 = Response()
    list_alumni(page=1, limit=12, response=r3, db=db_session, current_user=None)
    assert r3.headers.get("X-Cache") == "MISS"

    s3 = Response()
    get_public_placement_stats(response=s3, db=db_session)
    assert s3.headers.get("X-Cache") == "MISS"

    # 4. Referrals cache MISS -> HIT + search
    ref_r1 = Response()
    ref1 = list_referrals(page=1, limit=20, search="CUDA", response=ref_r1, db=db_session)
    assert ref_r1.headers.get("X-Cache") == "MISS"
    assert ref1.total == 1

    ref_r2 = Response()
    list_referrals(page=1, limit=20, search="CUDA", response=ref_r2, db=db_session)
    assert ref_r2.headers.get("X-Cache") == "HIT"

    # 5. Cache stats & /health diagnostics payload
    stats_snapshot = app_cache.stats()
    assert stats_snapshot["hits"] >= 3
    assert stats_snapshot["misses"] >= 4
    assert "directory" in stats_snapshot["namespaces"]

    # Bind SessionLocal in main temporarily to the test SQLite session factory or check structure
    orig_session_local = app_main.SessionLocal
    from sqlalchemy.orm import sessionmaker
    app_main.SessionLocal = sessionmaker(bind=db_session.get_bind())
    try:
        health_resp = app_main.health_check()
        assert health_resp.status_code == 200
        health_body = py_json.loads(health_resp.body.decode("utf-8"))
        assert health_body["status"] == "ok"
        assert health_body["database"]["connected"] is True
        assert isinstance(health_body["database"]["latency_ms"], (int, float))
        assert health_body["uptime_seconds"] >= 0
        assert "pool" in health_body["database"]
        assert "cache" in health_body and "hits" in health_body["cache"]
    finally:
        app_main.SessionLocal = orig_session_local


def test_hardening_otp_429_append_only_audit_cursor_and_tracing(db_session):
    """Verify per-account 429 OTP throttling with Retry-After, append-only AuditLog guard, consent_status, cursor pagination, and X-Request-ID tracing."""
    from datetime import date as py_date
    from fastapi import BackgroundTasks, HTTPException, Response
    from fastapi.testclient import TestClient
    from starlette.requests import Request
    from app.core.rate_limit import clear_account_otp_rate_limit
    from app.models import AlumniProfile, AuditLog
    from app.schemas.alumni import AlumniPublicOut
    from app.api.endpoints.auth import initiate_alumni_claim, ClaimInitiateRequest
    from app.api.endpoints.alumni import list_alumni
    from app.services.audit import record_audit_log
    import main as app_main

    clear_account_otp_rate_limit()

    # 1. Explicit consent_status + cursor pagination
    a1 = AlumniProfile(
        srn="R22EC001",
        first_name="Demo",
        last_name="One",
        email="r22ec001@reva.edu.in",
        dob=py_date(2004, 5, 10),
        personal_email="demo.one@gmail.com",
        is_claimed=False,
    )
    a2 = AlumniProfile(
        srn="R22EC002",
        first_name="Demo",
        last_name="Two",
        email="r22ec002@reva.edu.in",
        is_claimed=True,
    )
    db_session.add_all([a1, a2])
    db_session.commit()
    db_session.refresh(a1)
    db_session.refresh(a2)

    assert AlumniPublicOut.model_validate(a1).consent_status == "pending_consent"
    assert AlumniPublicOut.model_validate(a2).consent_status == "consented"

    p1 = list_alumni(page=1, cursor=None, limit=1, response=Response(), db=db_session, current_user=None)
    assert len(p1.items) == 1
    assert p1.next_cursor == p1.items[0].id
    p2 = list_alumni(page=1, cursor=p1.next_cursor, limit=1, response=Response(), db=db_session, current_user=None)
    assert len(p2.items) == 1
    assert p2.items[0].id < p1.items[0].id

    # 2. Per-account OTP 429 + Retry-After header after 3 attempts
    mock_req = Request({"type": "http", "method": "POST", "path": "/api/auth/claim/initiate", "headers": [], "client": ("127.0.0.1", 12345)})
    for _ in range(3):
        res = initiate_alumni_claim(
            request=mock_req,
            payload=ClaimInitiateRequest(srn="R22EC001", dob="2004-05-10"),
            background_tasks=BackgroundTasks(),
            db=db_session,
        )
        assert res["masked_email"] == "de******@gmail.com"

    throttled = False
    try:
        initiate_alumni_claim(
            request=mock_req,
            payload=ClaimInitiateRequest(srn="R22EC001", dob="2004-05-10"),
            background_tasks=BackgroundTasks(),
            db=db_session,
        )
    except HTTPException as exc:
        throttled = exc.status_code == 429 and int(exc.headers.get("Retry-After", "0")) > 0
    assert throttled

    # 3. Append-only AuditLog guard rejects update & delete
    log_row = record_audit_log(
        db_session,
        actor_id="system:test",
        actor_role="system",
        action="APPEND_ONLY_TEST",
        target_entity="audit_logs",
        commit=True,
    )
    db_session.refresh(log_row)

    update_blocked = False
    try:
        log_row.action = "TAMPERED"
        db_session.commit()
    except PermissionError:
        db_session.rollback()
        update_blocked = True
    assert update_blocked

    delete_blocked = False
    try:
        db_session.delete(log_row)
        db_session.commit()
    except PermissionError:
        db_session.rollback()
        delete_blocked = True
    assert delete_blocked

    # 4. X-Request-ID & X-Process-Time-Ms HTTP tracing headers via TestClient
    with TestClient(app_main.app) as client:
        resp = client.get("/health", headers={"X-Request-ID": "trace-rio-check-01"})
        assert resp.headers.get("X-Request-ID") == "trace-rio-check-01"
        assert float(resp.headers.get("X-Process-Time-Ms", "-1")) >= 0.0


