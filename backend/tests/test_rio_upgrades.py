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
    from fastapi import HTTPException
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

    # Verify claim persists permanently & defaults show_personal_email=True
    res = verify_alumni_claim(ClaimVerifyRequest(srn="R23EH072", otp="445566", password="StrongPassword1!"), db=db_session)
    assert res["is_claimed"] is True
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
        initiate_alumni_claim(ClaimInitiateRequest(srn="R23EH072", dob="2004-04-15"), db=db_session)
    except HTTPException as exc:
        reclaim_blocked = (exc.status_code == 400 and "already claimed" in exc.detail)
    assert reclaim_blocked

    # LinkedIn title/snippet parser
    parsed_title = _parse_linkedin_title_string("Meghana U - Software Engineer - METTLER TOLEDO | LinkedIn")
    assert parsed_title["name"] == "Meghana U"
    assert parsed_title["job_role"] == "Software Engineer"
    assert parsed_title["company"] == "METTLER TOLEDO"
    assert _extract_city_from_snippet("Bengaluru, Karnataka, India • Software Engineer") == "Bengaluru"
