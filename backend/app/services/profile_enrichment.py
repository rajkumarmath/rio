import html
import re
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.models import AlumniProfile

GITHUB_USERNAME_RE = re.compile(r"^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$")
LINKEDIN_SLUG_RE = re.compile(r"linkedin\.com/in/([a-zA-Z0-9_.-]+)", re.IGNORECASE)

CURATED_SKILLS = [
    "Python",
    "TypeScript",
    "JavaScript",
    "React",
    "Next.js",
    "FastAPI",
    "Django",
    "Flask",
    "Node.js",
    "Express",
    "Java",
    "Spring Boot",
    "C++",
    "C#",
    "Go",
    "Rust",
    "SQL",
    "PostgreSQL",
    "MySQL",
    "MongoDB",
    "Redis",
    "Machine Learning",
    "Deep Learning",
    "AI/ML",
    "Artificial Intelligence",
    "Data Science",
    "NLP",
    "Computer Vision",
    "PyTorch",
    "TensorFlow",
    "Scikit-Learn",
    "Pandas",
    "LangChain",
    "LLM",
    "Docker",
    "Kubernetes",
    "AWS",
    "Azure",
    "GCP",
    "DevOps",
    "CI/CD",
    "Terraform",
    "Linux",
    "Git",
    "REST API",
    "GraphQL",
    "System Design",
    "Tailwind CSS",
]


def extract_github_username(github_input: str) -> str:
    raw = (github_input or "").strip()
    if not raw:
        raise HTTPException(status_code=400, detail="GitHub username or profile URL is required.")

    raw = raw.lstrip("@")
    if "github.com" in raw.lower():
        if not raw.lower().startswith(("http://", "https://")):
            raw = f"https://{raw}"
        parsed = urlparse(raw)
        path_parts = [part for part in parsed.path.split("/") if part]
        if not path_parts:
            raise HTTPException(status_code=400, detail="Could not extract username from GitHub URL.")
        username = path_parts[0]
    else:
        username = raw.strip("/")

    if not GITHUB_USERNAME_RE.match(username):
        raise HTTPException(status_code=400, detail=f"Invalid GitHub username: '{username}'.")
    return username


async def fetch_github_profile(github_input: str) -> Dict[str, Any]:
    """
    Fetch public user profile and top 4 distinct languages from GitHub REST API.
    """
    username = extract_github_username(github_input)
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "REVA-AlumniSphere-RIO/2.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"

    user_url = f"https://api.github.com/users/{username}"
    repos_url = f"https://api.github.com/users/{username}/repos?sort=updated&per_page=10"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            user_res = await client.get(user_url, headers=headers)
            if user_res.status_code == 404:
                raise HTTPException(status_code=404, detail=f"GitHub user '{username}' was not found.")
            if user_res.status_code in (403, 429):
                raise HTTPException(
                    status_code=429,
                    detail="GitHub API rate limit reached. Try again later or configure GITHUB_TOKEN.",
                )
            if user_res.status_code >= 400:
                raise HTTPException(
                    status_code=400,
                    detail=f"GitHub API returned status {user_res.status_code}.",
                )

            user_data = user_res.json()

            top_languages: List[str] = []
            try:
                repos_res = await client.get(repos_url, headers=headers)
                if repos_res.status_code == 200:
                    repos = repos_res.json()
                    lang_counts: Counter = Counter()
                    for repo in repos:
                        if isinstance(repo, dict) and not repo.get("fork"):
                            lang = repo.get("language")
                            if lang and isinstance(lang, str):
                                lang_counts[lang.strip()] += 1
                    # Include forked repos only if non-forks yielded nothing
                    if not lang_counts:
                        for repo in repos:
                            if isinstance(repo, dict):
                                lang = repo.get("language")
                                if lang and isinstance(lang, str):
                                    lang_counts[lang.strip()] += 1
                    top_languages = [lang for lang, _ in lang_counts.most_common(4)]
            except httpx.HTTPError:
                top_languages = []
    except HTTPException:
        raise
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Failed to contact GitHub API: {exc}")

    raw_company = user_data.get("company")
    cleaned_company: Optional[str] = None
    if isinstance(raw_company, str) and raw_company.strip():
        cleaned_company = raw_company.strip().lstrip("@").strip() or None

    raw_loc = user_data.get("location")
    cleaned_city = raw_loc.strip() if isinstance(raw_loc, str) and raw_loc.strip() else None

    raw_bio = user_data.get("bio")
    cleaned_bio = raw_bio.strip() if isinstance(raw_bio, str) and raw_bio.strip() else None

    raw_name = user_data.get("name")
    cleaned_name = raw_name.strip() if isinstance(raw_name, str) and raw_name.strip() else None

    return {
        "github_username": user_data.get("login") or username,
        "github_url": user_data.get("html_url") or f"https://github.com/{username}",
        "github_avatar_url": user_data.get("avatar_url"),
        "name": cleaned_name,
        "github_bio": cleaned_bio,
        "company": cleaned_company,
        "city": cleaned_city,
        "github_repos_count": user_data.get("public_repos", 0),
        "github_followers": user_data.get("followers", 0),
        "github_top_languages": top_languages,
    }


def sync_github_to_profile(
    profile: AlumniProfile,
    github_data: Dict[str, Any],
    overwrite_existing: bool = False,
) -> AlumniProfile:
    """Apply fetched GitHub metadata to an AlumniProfile without clobbering manual fields unless requested."""
    profile.github_username = github_data.get("github_username")
    profile.github_url = github_data.get("github_url")
    profile.github_avatar_url = github_data.get("github_avatar_url")
    profile.github_bio = github_data.get("github_bio")
    profile.github_repos_count = github_data.get("github_repos_count")
    profile.github_followers = github_data.get("github_followers")
    profile.github_top_languages = github_data.get("github_top_languages") or []
    profile.github_last_synced_at = datetime.now(timezone.utc)

    if github_data.get("github_avatar_url") and (overwrite_existing or not profile.avatar_url):
        profile.avatar_url = github_data["github_avatar_url"]

    if github_data.get("github_bio") and (overwrite_existing or not profile.bio):
        profile.bio = github_data["github_bio"]

    if github_data.get("company") and (overwrite_existing or not profile.company):
        profile.company = github_data["company"]

    if github_data.get("city") and (overwrite_existing or not profile.city):
        profile.city = github_data["city"]
        profile.location = github_data["city"]

    if github_data.get("name") and (overwrite_existing or not (profile.name or "").strip()):
        profile.name = github_data["name"]

    return profile


def normalize_linkedin_url(linkedin_url: str) -> str:
    raw = (linkedin_url or "").strip()
    if not raw:
        raise HTTPException(status_code=400, detail="LinkedIn profile URL is required.")

    match = LINKEDIN_SLUG_RE.search(raw)
    if not match:
        raise HTTPException(
            status_code=400,
            detail="Invalid LinkedIn URL. Expected format: https://www.linkedin.com/in/username",
        )
    slug = match.group(1).strip("/")
    return f"https://www.linkedin.com/in/{slug}"


def extract_linkedin_keywords(text: str) -> List[str]:
    if not text:
        return []
    found: List[str] = []
    lower_text = text.lower()
    for skill in CURATED_SKILLS:
        pattern = r"(?<![a-z0-9])" + re.escape(skill.lower()) + r"(?![a-z0-9])"
        if re.search(pattern, lower_text):
            found.append(skill)
        if len(found) >= 10:
            break
    return found


def parse_linkedin_text(text: str) -> Dict[str, Any]:
    cleaned = (text or "").strip()
    if not cleaned:
        return {
            "linkedin_headline": None,
            "company": None,
            "job_role": None,
            "linkedin_skills": [],
            "linkedin_experience_summary": None,
        }

    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    first_line = lines[0][:250] if lines else None

    job_role: Optional[str] = None
    company: Optional[str] = None

    # Parse common "Software Engineer at Google" or "ML Engineer @ Startup" patterns
    segment = first_line.split("|")[0].strip() if first_line else ""
    at_match = re.search(r"^(.{2,80}?)\s+(?:at|@)\s+([A-Za-z0-9 &.,'-]{2,80})$", segment, re.IGNORECASE)
    if at_match:
        job_role = at_match.group(1).strip(" -|,")
        company = at_match.group(2).strip(" -|,")

    skills = extract_linkedin_keywords(cleaned)
    summary = cleaned[:2500] if len(lines) > 1 or len(cleaned) > 120 else None

    return {
        "linkedin_headline": first_line,
        "company": company,
        "job_role": job_role,
        "linkedin_skills": skills,
        "linkedin_experience_summary": summary,
    }


async def fetch_and_parse_linkedin(
    linkedin_url: str,
    profile_text_or_headline: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Validate & normalize LinkedIn URL, safely inspect OpenGraph metadata if reachable
    (ignoring LinkedIn 999/403 anti-bot walls), and merge pasted headline/summary text.
    """
    normalized_url = normalize_linkedin_url(linkedin_url)

    og_title: Optional[str] = None
    og_desc: Optional[str] = None

    try:
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
            resp = await client.get(
                normalized_url,
                headers={
                    "User-Agent": "Mozilla/5.0 (compatible; REVA-AlumniSphere/2.0)",
                    "Accept-Language": "en-US,en;q=0.9",
                },
            )
            if resp.status_code == 200 and resp.text:
                title_m = re.search(
                    r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']+)["\']',
                    resp.text,
                    re.IGNORECASE,
                )
                desc_m = re.search(
                    r'<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']+)["\']',
                    resp.text,
                    re.IGNORECASE,
                )
                if title_m:
                    candidate = html.unescape(title_m.group(1)).strip()
                    if "sign in" not in candidate.lower() and "linkedin" != candidate.lower():
                        og_title = candidate
                if desc_m:
                    candidate_desc = html.unescape(desc_m.group(1)).strip()
                    if "sign in" not in candidate_desc.lower() and "join now" not in candidate_desc.lower():
                        og_desc = candidate_desc
    except httpx.HTTPError:
        pass

    combined_parts = []
    if profile_text_or_headline and profile_text_or_headline.strip():
        combined_parts.append(profile_text_or_headline.strip())
    elif og_title or og_desc:
        if og_title:
            # og:title is often "Name - Role - Company | LinkedIn"
            stripped_title = re.sub(r"\s*\|\s*LinkedIn\s*$", "", og_title, flags=re.IGNORECASE).strip()
            parts = [p.strip() for p in stripped_title.split(" - ") if p.strip()]
            if len(parts) >= 2:
                combined_parts.append(" at ".join(parts[1:3]))
        if og_desc:
            combined_parts.append(og_desc)

    parsed = parse_linkedin_text("\n".join(combined_parts))
    return {
        "linkedin_url": normalized_url,
        **parsed,
    }


def sync_linkedin_to_profile(
    profile: AlumniProfile,
    linkedin_data: Dict[str, Any],
    overwrite_existing: bool = False,
) -> AlumniProfile:
    profile.linkedin_url = linkedin_data.get("linkedin_url") or profile.linkedin_url
    profile.linkedin_last_synced_at = datetime.now(timezone.utc)

    if linkedin_data.get("linkedin_headline"):
        profile.linkedin_headline = linkedin_data["linkedin_headline"]
    if linkedin_data.get("linkedin_skills"):
        profile.linkedin_skills = linkedin_data["linkedin_skills"]
    if linkedin_data.get("linkedin_experience_summary"):
        profile.linkedin_experience_summary = linkedin_data["linkedin_experience_summary"]
        if overwrite_existing or not profile.bio:
            profile.bio = linkedin_data["linkedin_experience_summary"][:1000]

    if linkedin_data.get("job_role") and (overwrite_existing or not profile.job_role):
        profile.job_role = linkedin_data["job_role"]
    if linkedin_data.get("company") and (overwrite_existing or not profile.company):
        profile.company = linkedin_data["company"]

    return profile
