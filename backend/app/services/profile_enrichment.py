import html
import ipaddress
import json
import re
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.models import AlumniProfile

GITHUB_USERNAME_RE = re.compile(r"^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$")
LINKEDIN_SLUG_RE = re.compile(r"^/in/([a-zA-Z0-9_.-]+)(?:/.*)?$", re.IGNORECASE)
GMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@gmail\.com", re.IGNORECASE)

ALLOWED_ENRICHMENT_HOSTS: Set[str] = {
    "github.com",
    "www.github.com",
    "linkedin.com",
    "www.linkedin.com",
    "html.duckduckgo.com",
    "www.bing.com",
}
ALLOWED_OUTBOUND_HOSTS: Set[str] = ALLOWED_ENRICHMENT_HOSTS | {"api.github.com"}


def validate_safe_external_url(raw_url: str, allowed_hosts: Optional[Set[str]] = None) -> str:
    """Strict SSRF guard: HTTPS only, allowlisted public hosts only, never IP literals/localhost/private subnets."""
    cleaned = (raw_url or "").strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="External URL is required.")

    parsed = urlparse(cleaned)
    if parsed.scheme.lower() != "https":
        raise HTTPException(status_code=400, detail="Only HTTPS URLs are permitted.")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="Credentials in URLs are not allowed.")

    hostname = (parsed.hostname or "").lower().rstrip(".")
    if not hostname:
        raise HTTPException(status_code=400, detail="Invalid URL hostname.")

    if hostname == "localhost" or hostname.endswith((".local", ".internal", ".localhost")):
        raise HTTPException(status_code=400, detail="Localhost and internal hostnames are blocked.")

    try:
        ipaddress.ip_address(hostname)
        raise HTTPException(status_code=400, detail="Direct IP addresses are not allowed.")
    except ValueError:
        pass

    effective_hosts = allowed_hosts if allowed_hosts is not None else ALLOWED_ENRICHMENT_HOSTS
    if hostname not in effective_hosts:
        raise HTTPException(
            status_code=400,
            detail=f"Host '{hostname}' is not in the permitted allowlist.",
        )
    return cleaned


async def _ssrf_request_hook(request: httpx.Request) -> None:
    validate_safe_external_url(str(request.url), allowed_hosts=ALLOWED_OUTBOUND_HOSTS)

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
    if "://" in raw or "." in raw or ":" in raw or "/" in raw:
        candidate = raw if "://" in raw else f"https://{raw}"
        validate_safe_external_url(candidate, allowed_hosts={"github.com", "www.github.com"})
        parsed = urlparse(candidate)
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

    user_url = validate_safe_external_url(f"https://api.github.com/users/{username}", allowed_hosts={"api.github.com"})
    repos_url = validate_safe_external_url(f"https://api.github.com/users/{username}/repos?sort=updated&per_page=10", allowed_hosts={"api.github.com"})

    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=False, event_hooks={"request": [_ssrf_request_hook]}) as client:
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
    """Apply fetched GitHub metadata (without fetching/overwriting avatar) to an AlumniProfile."""
    profile.github_username = github_data.get("github_username")
    profile.github_url = github_data.get("github_url")
    profile.github_avatar_url = None
    profile.github_bio = github_data.get("github_bio")
    profile.github_repos_count = github_data.get("github_repos_count")
    profile.github_followers = github_data.get("github_followers")
    profile.github_top_languages = github_data.get("github_top_languages") or []
    profile.github_last_synced_at = datetime.now(timezone.utc)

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

    candidate = raw if "://" in raw else f"https://{raw}"
    validate_safe_external_url(candidate, allowed_hosts={"linkedin.com", "www.linkedin.com"})
    parsed = urlparse(candidate)
    match = LINKEDIN_SLUG_RE.match(parsed.path or "")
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
    gmail_matches = GMAIL_RE.findall(cleaned)
    extracted_gmail = gmail_matches[0].lower() if gmail_matches else None

    return {
        "linkedin_headline": first_line,
        "company": company,
        "job_role": job_role,
        "linkedin_skills": skills,
        "linkedin_experience_summary": summary,
        "extracted_gmail": extracted_gmail,
    }


def _extract_json_ld_person(page_html: str) -> Dict[str, Any]:
    """Parse schema.org Person JSON-LD blocks if embedded on public LinkedIn page."""
    result: Dict[str, Any] = {}
    scripts = re.findall(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        page_html,
        re.IGNORECASE | re.DOTALL,
    )
    for raw_json in scripts:
        try:
            data = json.loads(raw_json.strip())
        except Exception:
            continue
        nodes = data if isinstance(data, list) else (data.get("@graph", [data]) if isinstance(data, dict) else [])
        for node in nodes:
            if not isinstance(node, dict):
                continue
            node_type = node.get("@type")
            is_person = node_type == "Person" or (isinstance(node_type, list) and "Person" in node_type)
            if not is_person:
                continue
            if isinstance(node.get("name"), str):
                result["name"] = node["name"].strip()
            if isinstance(node.get("jobTitle"), str):
                result["job_role"] = node["jobTitle"].strip()
            elif isinstance(node.get("jobTitle"), list) and node["jobTitle"]:
                result["job_role"] = str(node["jobTitle"][0]).strip()
            works_for = node.get("worksFor")
            if isinstance(works_for, list) and works_for and isinstance(works_for[0], dict):
                if isinstance(works_for[0].get("name"), str):
                    result["company"] = works_for[0]["name"].strip()
            elif isinstance(works_for, dict) and isinstance(works_for.get("name"), str):
                result["company"] = works_for["name"].strip()
            addr = node.get("address")
            if isinstance(addr, dict):
                loc = addr.get("addressLocality") or addr.get("addressRegion")
                if isinstance(loc, str) and loc.strip():
                    result["city"] = loc.strip()
            img = node.get("image")
            if isinstance(img, dict) and isinstance(img.get("contentUrl"), str):
                result["avatar_url"] = img["contentUrl"].strip()
            elif isinstance(img, str) and img.strip():
                result["avatar_url"] = img.strip()
            if isinstance(node.get("description"), str):
                result["bio"] = node["description"].strip()
            break
    return result


def _parse_linkedin_title_string(raw_title: str) -> Dict[str, Optional[str]]:
    """Parse 'Name - Role - Company | LinkedIn' or 'Name - Role at Company | LinkedIn' titles."""
    cleaned = re.sub(r"\s*\|\s*LinkedIn\s*$", "", html.unescape(raw_title or ""), flags=re.IGNORECASE).strip()
    parts = [p.strip() for p in re.split(r"\s+[-\u2013\u2014]\s+", cleaned) if p.strip()]
    out: Dict[str, Optional[str]] = {"name": None, "job_role": None, "company": None, "headline": None}
    if not parts:
        return out

    out["name"] = parts[0]
    if len(parts) >= 3:
        out["job_role"] = parts[1]
        out["company"] = parts[2]
        out["headline"] = f"{parts[1]} at {parts[2]}"
    elif len(parts) == 2:
        second = parts[1]
        out["headline"] = second
        at_m = re.search(r"^(.{2,80}?)\s+(?:at|@)\s+([A-Za-z0-9 &.,'-]{2,80})$", second, re.IGNORECASE)
        if at_m:
            out["job_role"] = at_m.group(1).strip(" -|,")
            out["company"] = at_m.group(2).strip(" -|,")
        else:
            out["job_role"] = second
    return out


def _extract_city_from_snippet(text: str) -> Optional[str]:
    if not text:
        return None
    loc_m = re.search(
        r"(?:Location\s*:\s*|\b)(Bengaluru|Bangalore|Hyderabad|Mumbai|Pune|Chennai|Delhi|New Delhi|Gurugram|Gurgaon|Noida|Kolkata|Mysuru|Mysore|Kochi|Coimbatore)\b",
        text,
        re.IGNORECASE,
    )
    if loc_m:
        city = loc_m.group(1).strip()
        if city.lower() == "bangalore":
            return "Bengaluru"
        return city
    return None


def _strip_html_tags(raw: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))).strip()


USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Firefox/128.0",
]


async def _query_duckduckgo_linkedin(slug: str) -> Dict[str, Optional[str]]:
    """Query DuckDuckGo HTML public search index for indexed LinkedIn title and snippet."""
    queries = [f'"linkedin.com/in/{slug}"', f"site:linkedin.com/in/{slug}"]
    for idx, query_str in enumerate(queries):
        headers = {
            "User-Agent": USER_AGENTS[idx % len(USER_AGENTS)],
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        }
        try:
            ddg_url = validate_safe_external_url("https://html.duckduckgo.com/html/", allowed_hosts={"html.duckduckgo.com"})
            async with httpx.AsyncClient(timeout=10.0, follow_redirects=False, event_hooks={"request": [_ssrf_request_hook]}) as client:
                resp = await client.get(
                    ddg_url,
                    params={"q": query_str},
                    headers=headers,
                )
                if resp.status_code != 200 or not resp.text:
                    continue

                titles = re.findall(
                    r'<a[^>]+class=["\'][^"\']*result__a[^"\']*["\'][^>]*>(.*?)</a>',
                    resp.text,
                    re.IGNORECASE | re.DOTALL,
                )
                snippets = re.findall(
                    r'<(?:a|div|span)[^>]+class=["\'][^"\']*result__snippet[^"\']*["\'][^>]*>(.*?)</(?:a|div|span)>',
                    resp.text,
                    re.IGNORECASE | re.DOTALL,
                )
                if titles:
                    return {
                        "title": _strip_html_tags(titles[0]),
                        "snippet": _strip_html_tags(snippets[0]) if snippets else None,
                    }
        except httpx.HTTPError:
            continue
    return {}


async def _query_bing_linkedin(slug: str) -> Dict[str, Optional[str]]:
    """Query Bing public web search index for LinkedIn title and snippet."""
    headers = {
        "User-Agent": USER_AGENTS[1],
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }
    try:
        bing_url = validate_safe_external_url("https://www.bing.com/search", allowed_hosts={"www.bing.com"})
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=False, event_hooks={"request": [_ssrf_request_hook]}) as client:
            resp = await client.get(
                bing_url,
                params={"q": f"site:linkedin.com/in/{slug}"},
                headers=headers,
            )
            if resp.status_code != 200 or not resp.text:
                return {}

            algo_blocks = re.findall(
                r'<li[^>]+class=["\'][^"\']*b_algo[^"\']*["\'][^>]*>(.*?)</li>',
                resp.text,
                re.IGNORECASE | re.DOTALL,
            )
            for block in algo_blocks[:3]:
                if "linkedin.com" not in block.lower():
                    continue
                h2_m = re.search(r"<h2[^>]*>(.*?)</h2>", block, re.IGNORECASE | re.DOTALL)
                p_m = re.search(r"<p[^>]*>(.*?)</p>", block, re.IGNORECASE | re.DOTALL)
                title = _strip_html_tags(h2_m.group(1)) if h2_m else None
                snippet = _strip_html_tags(p_m.group(1)) if p_m else None
                if title:
                    return {"title": title, "snippet": snippet}
    except httpx.HTTPError:
        pass
    return {}


async def fetch_and_parse_linkedin(
    linkedin_url: str,
    profile_text_or_headline: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Resolve LinkedIn public metadata cleanly via:
    Step A: Proxycurl or SerpAPI if configured.
    Step B: Public search index snippet lookup (DuckDuckGo HTML, never IP-blocked by LinkedIn).
    Step C: Fallback text & OpenGraph parsing for role, company, skills, city, bio, and @gmail.com.
    """
    normalized_url = normalize_linkedin_url(linkedin_url)
    parsed_li = urlparse(normalized_url)
    slug_m = LINKEDIN_SLUG_RE.match(parsed_li.path or "")
    slug = slug_m.group(1) if slug_m else ""
    fallback_clean = (profile_text_or_headline or "").strip()

    extracted_name: Optional[str] = None
    extracted_city: Optional[str] = None
    extracted_avatar: Optional[str] = None
    extracted_bio: Optional[str] = None
    extracted_role: Optional[str] = None
    extracted_company: Optional[str] = None
    extracted_headline: Optional[str] = None
    extracted_skills: List[str] = []
    authwall_blocked = False

    # Step A1: Optional Proxycurl API
    if settings.PROXYCURL_API_KEY and settings.PROXYCURL_API_KEY.strip():
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                pc_res = await client.get(
                    "https://nubela.co/proxycurl/api/v2/linkedin",
                    params={"url": normalized_url, "use_cache": "if-present"},
                    headers={"Authorization": f"Bearer {settings.PROXYCURL_API_KEY.strip()}"},
                )
                if pc_res.status_code == 200:
                    pc = pc_res.json()
                    extracted_name = pc.get("full_name") or None
                    extracted_headline = pc.get("headline") or None
                    extracted_bio = pc.get("summary") or None
                    extracted_city = pc.get("city") or None
                    extracted_avatar = pc.get("profile_pic_url") or None
                    exps = pc.get("experiences") or []
                    if exps and isinstance(exps[0], dict):
                        extracted_company = exps[0].get("company") or None
                        extracted_role = exps[0].get("title") or pc.get("occupation") or None
                    if isinstance(pc.get("skills"), list):
                        extracted_skills = [str(s).strip() for s in pc["skills"] if str(s).strip()][:10]
        except httpx.HTTPError:
            pass

    # Step A2: Optional SerpAPI Google search lookup
    if not (extracted_headline or extracted_bio) and settings.SERPAPI_KEY and settings.SERPAPI_KEY.strip() and slug:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                serp_res = await client.get(
                    "https://serpapi.com/search.json",
                    params={
                        "engine": "google",
                        "q": f"site:linkedin.com/in/{slug}",
                        "api_key": settings.SERPAPI_KEY.strip(),
                    },
                )
                if serp_res.status_code == 200:
                    organic = serp_res.json().get("organic_results") or []
                    if organic and isinstance(organic[0], dict):
                        t_info = _parse_linkedin_title_string(organic[0].get("title") or "")
                        extracted_name = extracted_name or t_info["name"]
                        extracted_role = extracted_role or t_info["job_role"]
                        extracted_company = extracted_company or t_info["company"]
                        extracted_headline = extracted_headline or t_info["headline"]
                        snippet = (organic[0].get("snippet") or "").strip()
                        if snippet:
                            extracted_bio = snippet
                            extracted_city = extracted_city or _extract_city_from_snippet(snippet)
        except httpx.HTTPError:
            pass

    # Step B: Public Search Engine Index lookup (DuckDuckGo + Bing, bypasses LinkedIn 999 IP block)
    if not (extracted_headline or extracted_bio) and slug:
        search_hit = await _query_duckduckgo_linkedin(slug)
        if not search_hit.get("title"):
            search_hit = await _query_bing_linkedin(slug)
        if search_hit.get("title"):
            t_info = _parse_linkedin_title_string(search_hit["title"] or "")
            extracted_name = extracted_name or t_info["name"]
            extracted_role = extracted_role or t_info["job_role"]
            extracted_company = extracted_company or t_info["company"]
            extracted_headline = extracted_headline or t_info["headline"]
        if search_hit.get("snippet"):
            extracted_bio = search_hit["snippet"]
            extracted_city = extracted_city or _extract_city_from_snippet(search_hit["snippet"] or "")

    # Step B2: Direct OpenGraph + JSON-LD fallback only if search index returned nothing
    og_title: Optional[str] = None
    og_desc: Optional[str] = None
    if not (extracted_headline or extracted_bio):
        try:
            safe_li_url = validate_safe_external_url(normalized_url, allowed_hosts={"linkedin.com", "www.linkedin.com"})
            async with httpx.AsyncClient(timeout=6.0, follow_redirects=False, event_hooks={"request": [_ssrf_request_hook]}) as client:
                resp = await client.get(
                    safe_li_url,
                    headers={
                        "User-Agent": "Mozilla/5.0 (compatible; REVA-AlumniSphere/2.0)",
                        "Accept-Language": "en-US,en;q=0.9",
                    },
                )
                if resp.status_code in (403, 429, 999):
                    authwall_blocked = True
                elif resp.status_code == 200 and resp.text:
                    lower_html = resp.text.lower()
                    if "authwall" in str(resp.url).lower() or ("sign in" in lower_html and "linkedin" in lower_html and "og:description" not in lower_html):
                        authwall_blocked = True
                    else:
                        ld = _extract_json_ld_person(resp.text)
                        extracted_name = extracted_name or ld.get("name")
                        extracted_role = extracted_role or ld.get("job_role")
                        extracted_company = extracted_company or ld.get("company")
                        extracted_city = extracted_city or ld.get("city")
                        extracted_avatar = extracted_avatar or ld.get("avatar_url")
                        extracted_bio = extracted_bio or ld.get("bio")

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
                        img_m = re.search(
                            r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
                            resp.text,
                            re.IGNORECASE,
                        )
                        if title_m:
                            candidate = html.unescape(title_m.group(1)).strip()
                            if "sign in" not in candidate.lower() and candidate.lower() != "linkedin":
                                og_title = candidate
                                t_info = _parse_linkedin_title_string(og_title)
                                extracted_name = extracted_name or t_info["name"]
                                extracted_role = extracted_role or t_info["job_role"]
                                extracted_company = extracted_company or t_info["company"]
                                extracted_headline = extracted_headline or t_info["headline"]
                        if desc_m:
                            candidate_desc = html.unescape(desc_m.group(1)).strip()
                            if "sign in" not in candidate_desc.lower() and "join now" not in candidate_desc.lower():
                                og_desc = candidate_desc
                                extracted_city = extracted_city or _extract_city_from_snippet(og_desc)
                        if img_m and not extracted_avatar:
                            img_cand = html.unescape(img_m.group(1)).strip()
                            if "static.licdn.com" in img_cand or "media.licdn.com" in img_cand:
                                if "ghost" not in img_cand.lower() and "default" not in img_cand.lower():
                                    extracted_avatar = img_cand
                else:
                    authwall_blocked = True
        except httpx.HTTPError:
            authwall_blocked = True

    # Step C: Merge fallback text (if provided) with indexed results
    combined_parts = []
    if fallback_clean:
        combined_parts.append(fallback_clean)
    if extracted_headline:
        combined_parts.append(extracted_headline)
    if extracted_bio:
        combined_parts.append(extracted_bio)
    elif og_desc:
        combined_parts.append(og_desc)

    combined_text = "\n".join(combined_parts)
    parsed = parse_linkedin_text(fallback_clean if fallback_clean else combined_text)

    if authwall_blocked and not fallback_clean and not (extracted_headline or og_title or extracted_bio):
        return {
            "status": "authwall_blocked",
            "message": "No public LinkedIn index snippet was found and direct fetch was blocked. Paste your LinkedIn headline/About/Contact text below to auto-extract role, company, skills, and Gmail, or add your Gmail manually.",
            "linkedin_url": normalized_url,
            "extracted_gmail": None,
            "linkedin_headline": None,
            "company": None,
            "job_role": None,
            "linkedin_skills": [],
            "linkedin_experience_summary": None,
        }

    merged_skills = extracted_skills or extract_linkedin_keywords(combined_text)
    gmail_scan_pool = "\n".join(x for x in [combined_text, extracted_bio or "", og_desc or ""] if x)
    gmail_hits = GMAIL_RE.findall(gmail_scan_pool)
    extracted_gmail = gmail_hits[0].lower() if gmail_hits else parsed.get("extracted_gmail")

    resolved_role = parsed.get("job_role") or extracted_role
    resolved_company = parsed.get("company") or extracted_company
    resolved_city = extracted_city or _extract_city_from_snippet(combined_text)
    resolved_bio = parsed.get("linkedin_experience_summary") or extracted_bio or og_desc

    return {
        "status": "ok",
        "message": "LinkedIn profile details extracted successfully.",
        "linkedin_url": normalized_url,
        "name": extracted_name,
        "city": resolved_city,
        "avatar_url": extracted_avatar,
        "bio": resolved_bio,
        "linkedin_headline": (parsed.get("linkedin_headline") if fallback_clean else None) or extracted_headline or parsed.get("linkedin_headline"),
        "company": resolved_company,
        "job_role": resolved_role,
        "linkedin_skills": merged_skills,
        "linkedin_experience_summary": resolved_bio,
        "extracted_gmail": extracted_gmail,
    }


fetch_linkedin_profile = fetch_and_parse_linkedin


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
    elif linkedin_data.get("bio") and (overwrite_existing or not profile.bio):
        profile.bio = linkedin_data["bio"][:1000]

    if linkedin_data.get("job_role") and (overwrite_existing or not profile.job_role):
        profile.job_role = linkedin_data["job_role"]
    if linkedin_data.get("company") and (overwrite_existing or not profile.company):
        profile.company = linkedin_data["company"]
    if linkedin_data.get("city") and (overwrite_existing or not profile.city):
        profile.city = linkedin_data["city"]
        profile.location = linkedin_data["city"]
    if linkedin_data.get("avatar_url") and (overwrite_existing or not profile.avatar_url):
        profile.avatar_url = linkedin_data["avatar_url"]
    if linkedin_data.get("name") and (overwrite_existing or not (profile.name or "").strip()):
        profile.name = linkedin_data["name"]
    if linkedin_data.get("extracted_gmail") and (overwrite_existing or not profile.personal_email):
        profile.personal_email = linkedin_data["extracted_gmail"]

    return profile
