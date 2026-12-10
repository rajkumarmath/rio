from datetime import date
from sqlalchemy.orm import Session
from app.models import SiteSectionContent, AlumniConversation, CampusEvent


DEFAULT_SECTIONS = [
    {
        "section_key": "hero",
        "title": "REVA University AlumniSphere Hero",
        "content_json": {
            "badge_primary": "REVA UNIVERSITY • ACT 2012",
            "badge_secondary": "NAAC A+ ACCREDITED",
            "badge_tertiary": "35,000+ GLOBAL ALUMNI",
            "headline": "Building Dreams. Designing Future. Connected Forever.",
            "subheadline": "The official institutional portal of the REVA University Alumni Association (RUAA), Rukmini Knowledge Park, Bengaluru. Discover verified graduate cohorts, placement analytics, mentorship, and career referrals.",
            "banner_image": "/reva_campus_main.jpg",
        },
    },
    {
        "section_key": "about_reva",
        "title": "About REVA University & RUAA",
        "content_json": {
            "established_act": "REVA University Act 2012",
            "recognitions": "UGC Recognized, AICTE Approved & NAAC A+ Accredited",
            "campus_address": "Rukmini Knowledge Park, Kattigenahalli, Yelahanka, Bengaluru - 560064",
            "framework": "Choice Based Credit System (CBCS) and Continuous Assessment & Grading Pattern (CAGP)",
            "students_count": "15,000+",
            "alumni_count": "35,000+",
            "ug_programs": "49 Full-Time UG Programs",
            "pg_programs": "28 Full-Time & 2 Part-Time PG Programs",
            "university_overview": "Established under the Government of Karnataka Act No. 13 of 2013 (REVA University Act 2012), REVA University is a multidisciplinary private university recognized by the UGC, approved by AICTE, and accredited with NAAC A+. Spread across a lush 45-acre campus at Rukmini Knowledge Park in Yelahanka, Bengaluru, REVA delivers outcome-based education anchored in the Choice Based Credit System (CBCS) and Continuous Assessment & Grading Pattern (CAGP).",
            "alumni_community_overview": "The REVA University Alumni Association (RUAA) serves as the lifelong institutional bridge connecting over 35,000 graduates with current scholars, faculty mentors, and global recruiters. Through regional chapters, annual reunions, the Alumni Book Bank, and career mentorship initiatives, RUAA nurtures alma mater pride worldwide.",
        },
    },
    {
        "section_key": "leadership",
        "title": "From the Leadership Desk",
        "content_json": {
            "leaders": [
                {
                    "name": "Dr. P. Shyama Raju",
                    "designation": "Chancellor, REVA University",
                    "role_tag": "Chief Patron, RUAA",
                    "message": "Our alumni carry the values of REVA University into global research laboratories, technology enterprises, and civic leadership. We warmly welcome every graduate to mentor students, post career opportunities, and celebrate alma mater milestones together at Rukmini Knowledge Park.",
                },
                {
                    "name": "Mr. Umesh S. Raju",
                    "designation": "Pro Chancellor, REVA University",
                    "role_tag": "Patron, RUAA",
                    "message": "Sustained excellence comes from bridging classroom learning with real-world industry innovation. By strengthening our global REVA alumni network, we empower current cohorts with technical mentorship, startup incubation at REVA NEST, and international collaborations.",
                },
            ]
        },
    },
    {
        "section_key": "services",
        "title": "Official Alumni Services & REVA Ecosystem",
        "content_json": {
            "abroad_connect": {
                "title": "Abroad Connect",
                "subtitle": "Higher Studies & Global Chapters",
                "items": [
                    {"title": "Referral for Higher Studies", "description": "Connect with REVA alumni studying at international universities for SOP & application guidance."},
                    {"title": "International University Guidance", "description": "Peer insights on MS, MBA, and PhD admissions across the US, UK, Germany, Canada, and Australia."},
                    {"title": "Internships & Scholarship Opportunities", "description": "Explore global research internships and merit scholarship pathways shared by alumni."},
                ],
            },
            "alumni_assist": {
                "title": "Alumni Assist",
                "subtitle": "Registrar & Administrative Desk",
                "items": [
                    {"title": "Official Academic Transcripts", "description": "Apply for sealed university transcripts required for WES evaluation, higher education, and employment."},
                    {"title": "Transfer Certificate (TC)", "description": "Single-window processing for Transfer Certificate issuance via the Registrar Secretariat."},
                    {"title": "Migration Certificate", "description": "Official Migration Certificate request and academic credential endorsement."},
                    {"title": "Campus Guest House Accommodation", "description": "Request campus guest house stays and visitor entry passes when revisiting Rukmini Knowledge Park."},
                ],
            },
            "social_activity": {
                "title": "Social Activity & Giving Back",
                "subtitle": "Student Welfare & RUAA Impact",
                "items": [
                    {"title": "Scholarships & Student Project Funding", "description": "Alumni-backed financial grants and seed support for capstone student innovations."},
                    {"title": "Best Project Awards & RUAA Endowment Gold Medal", "description": "Recognizing the Best Outgoing Student and exemplary final-year engineering & research projects."},
                    {"title": "Alumni Book Bank & Volunteering", "description": "Contribute technical reference books to the Central Library Book Bank or volunteer for campus drives."},
                    {"title": "Abhivriddhi Healthcare & Infrastructure Contributions", "description": "Supporting rural community healthcare outreach under Abhivriddhi and campus development funds."},
                ],
            },
            "ecosystem_links": [
                {"label": "REVA University", "description": "Official University Portal", "url": "https://www.reva.edu.in"},
                {"label": "REVA NEST", "description": "Technology Business Incubator", "url": "https://www.revanest.com"},
                {"label": "RACE", "description": "REVA Academy for Corporate Excellence", "url": "https://race.reva.edu.in"},
                {"label": "REVA Online", "description": "Online Degree & Executive Learning", "url": "https://revaonline.in"},
            ],
        },
    },
    {
        "section_key": "contact_directory",
        "title": "Important University Contacts",
        "content_json": {
            "campus_name": "REVA University — Rukmini Knowledge Park",
            "address": "Rukmini Knowledge Park, Kattigenahalli, Yelahanka, Bangalore 560064, Karnataka, India",
            "phone": "+91-90211 90211 / 080-46966966",
            "emails": ["alumni@reva.edu.in", "support@reva.edu.in"],
            "officials": [
                {
                    "name": "Dr. P. Shyama Raju",
                    "designation": "Chancellor",
                    "email": "alumni@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Dr. N. Ramesh",
                    "designation": "Vice-Chancellor (I/C)",
                    "email": "vc@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Dr. Narayanaswamy K. S.",
                    "designation": "Registrar (I/C)",
                    "email": "registrar@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Dr. Beena",
                    "designation": "Controller of Examinations",
                    "email": "coe@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Dr. N. Ramesh",
                    "designation": "Dean – Training, Placement & Planning",
                    "email": "placement@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Dr. Shinu Abhi",
                    "designation": "Corporate Programs",
                    "email": "shinuabhi@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Mr. Neelakanta H. S.",
                    "designation": "Deputy Registrar",
                    "email": "neelakanta.hs@reva.edu.in",
                    "phone": "080-46966966",
                },
                {
                    "name": "Dr. Y. Ramalinga Reddy",
                    "designation": "Director, Admin",
                    "email": "ramalingareddy@reva.edu.in",
                    "phone": "080-46966260",
                },
            ],
        },
    },
    {
        "section_key": "footer_info",
        "title": "Official Portal Footer Information",
        "content_json": {
            "organization": "REVA University • REVA University Alumni Association (RUAA)",
            "address": "Rukmini Knowledge Park, Kattigenahalli, Yelahanka, Bengaluru - 560064, Karnataka, India",
            "phone": "+91-90211 90211 / 080-46966966",
            "primary_email": "alumni@reva.edu.in",
            "support_email": "support@reva.edu.in",
            "legal_note": "Established under REVA University Act 2012 (Govt. of Karnataka Act No. 13 of 2013) • NAAC A+ Accredited",
        },
    },
]

DEFAULT_CONVERSATIONS = [
    {
        "author_name": "REVA Physics Gold Medalist",
        "batch_and_degree": "M.Sc. Physics (Gold Medalist), 2018-2020",
        "quote": "The faculty mentorship and laboratory research ecosystem at REVA University gave me the confidence to pursue international scientific research and guide incoming postgraduates.",
        "is_featured": True,
        "display_order": 1,
    },
    {
        "author_name": "REVA Computing Alumnus",
        "batch_and_degree": "B.Tech CSE / AIML Cohort, 2020-2024",
        "quote": "Hands-on hackathons, CBCS interdisciplinary electives, and career preparation workshops helped transition smoothly from classroom fundamentals to production software engineering.",
        "is_featured": True,
        "display_order": 2,
    },
    {
        "author_name": "REVA Startup Founder",
        "batch_and_degree": "B.Tech ECE & REVA NEST Incubatee, 2017-2021",
        "quote": "REVA NEST incubation mentorship and RUAA alumni connections provided our earliest technical feedback and industry introductions.",
        "is_featured": True,
        "display_order": 3,
    },
]

DEFAULT_EVENTS = [
    {
        "title": "RUAA Grand Alumni Meet & Annual Homecoming",
        "event_date": date(2026, 12, 19),
        "category": "Reunion",
        "summary": "Flagship annual gathering at Rukmini Knowledge Park celebrating milestone batches, Distinguished Alumni Awards, and student scholarship endowments.",
        "report_url": "/association",
        "is_published": True,
    },
    {
        "title": "Alumni Talk: Production AI & Cloud Architecture",
        "event_date": date(2026, 11, 22),
        "category": "Alumni Talk",
        "summary": "Interactive session with REVA graduates working across global product engineering teams covering system design, ML deployment, and interview preparation.",
        "report_url": "/mentorship",
        "is_published": True,
    },
    {
        "title": "Final Year Industry Induction & Referral Workshop",
        "event_date": date(2026, 10, 28),
        "category": "Induction",
        "summary": "Collaborative workshop hosted with Training, Placement & Planning and RUAA mentors to onboard graduating cohorts onto REVA AlumniSphere.",
        "report_url": "/referrals",
        "is_published": True,
    },
]


def ensure_cms_seeded(db: Session) -> None:
    changed = False

    existing_keys = {
        row[0] for row in db.query(SiteSectionContent.section_key).all()
    }
    for sec in DEFAULT_SECTIONS:
        if sec["section_key"] not in existing_keys:
            db.add(
                SiteSectionContent(
                    section_key=sec["section_key"],
                    title=sec["title"],
                    content_json=sec["content_json"],
                )
            )
            changed = True

    if db.query(AlumniConversation).count() == 0:
        for conv in DEFAULT_CONVERSATIONS:
            db.add(AlumniConversation(**conv))
        changed = True

    if db.query(CampusEvent).count() == 0:
        for ev in DEFAULT_EVENTS:
            db.add(CampusEvent(**ev))
        changed = True

    if changed:
        db.commit()
