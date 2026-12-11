"use client";

import { useState, useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Alumni } from "@/lib/api";
import { previewGitHubAdminAction, fetchLinkedInPreviewAdminAction } from "@/app/actions";

interface AdminAlumniActionState {
  error?: string;
  data?: unknown;
}

interface GitHubPreview {
  github_username?: string;
  github_url?: string;
  github_avatar_url?: string;
  github_bio?: string;
  company?: string;
  city?: string;
  github_repos_count?: number;
  github_followers?: number;
  github_top_languages?: string[];
}

export default function AdminAlumniForm({
  initialData,
  submitLabel,
  onSubmitAction,
}: {
  initialData?: Partial<Alumni>;
  submitLabel: string;
  onSubmitAction: (formData: FormData) => Promise<AdminAlumniActionState>;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    async (_prevState: AdminAlumniActionState | null, formData: FormData) => {
      return await onSubmitAction(formData);
    },
    null
  );

  const [srn, setSrn] = useState(initialData?.srn || "");
  const [firstName, setFirstName] = useState(initialData?.first_name || "");
  const [lastName, setLastName] = useState(initialData?.last_name || "");
  const [email, setEmail] = useState(initialData?.email || "");
  const [revaEmail, setRevaEmail] = useState(initialData?.reva_email || "");
  const [personalEmail, setPersonalEmail] = useState(initialData?.personal_email || "");
  const [phone, setPhone] = useState(initialData?.contact_no || initialData?.phone || "");
  const [dob, setDob] = useState(initialData?.dob || "");
  const [program, setProgram] = useState(initialData?.program || "AIML");
  const [section, setSection] = useState(initialData?.section || "");
  const [batchYear, setBatchYear] = useState(
    initialData?.batch_year ? String(initialData.batch_year) : "2026"
  );
  const [location, setLocation] = useState(initialData?.city || initialData?.location || "");
  const [company, setCompany] = useState(initialData?.company || "");
  const [jobRole, setJobRole] = useState(initialData?.job_role || "");
  const [packageLpa, setPackageLpa] = useState(
    initialData?.package_lpa !== null && initialData?.package_lpa !== undefined
      ? String(initialData.package_lpa)
      : ""
  );
  const [githubUrl, setGithubUrl] = useState(initialData?.github_url || "");
  const [linkedinUrl, setLinkedinUrl] = useState(initialData?.linkedin_url || "");
  const [bio, setBio] = useState(initialData?.bio || "");

  const [previewingGithub, setPreviewingGithub] = useState(false);
  const [githubPreview, setGithubPreview] = useState<GitHubPreview | null>(null);
  const [githubError, setGithubError] = useState<string | null>(null);

  const [fetchingLinkedin, setFetchingLinkedin] = useState(false);
  const [linkedinFallback, setLinkedinFallback] = useState("");
  const [linkedinNotice, setLinkedinNotice] = useState<string | null>(null);
  const [linkedinError, setLinkedinError] = useState<string | null>(null);

  useEffect(() => {
    if (state?.data) {
      router.push("/admin/alumni");
      router.refresh();
    }
  }, [state?.data, router]);

  const handleFetchGithubPreview = async () => {
    if (!githubUrl.trim()) {
      setGithubError("Enter a GitHub username or profile URL first.");
      return;
    }
    setPreviewingGithub(true);
    setGithubError(null);
    const res = await previewGitHubAdminAction(githubUrl.trim());
    setPreviewingGithub(false);

    if (res.error) {
      setGithubError(res.error);
      setGithubPreview(null);
      return;
    }
    const gh = (res.data || {}) as GitHubPreview;
    setGithubPreview(gh);
    if (gh.github_url) setGithubUrl(gh.github_url);
    if (gh.company && !company) setCompany(gh.company);
    if (gh.city && !location) setLocation(gh.city);
    if (gh.github_bio && !bio) setBio(gh.github_bio);
  };

  const handleFetchLinkedinPreview = async () => {
    if (!linkedinUrl.trim()) {
      setLinkedinError("Enter a LinkedIn profile URL first.");
      return;
    }
    setFetchingLinkedin(true);
    setLinkedinError(null);
    setLinkedinNotice(null);

    const res = await fetchLinkedInPreviewAdminAction({
      linkedin_url: linkedinUrl.trim(),
      fallback_text: linkedinFallback.trim() || undefined,
    });
    setFetchingLinkedin(false);

    if (res.error) {
      setLinkedinError(res.error);
      return;
    }

    const li = (res.data || {}) as {
      status?: string;
      message?: string;
      linkedin_url?: string;
      company?: string;
      job_role?: string;
      city?: string;
      bio?: string;
      extracted_gmail?: string;
      linkedin_skills?: string[];
    };

    if (li.linkedin_url) setLinkedinUrl(li.linkedin_url);
    if (li.status === "authwall_blocked") {
      setLinkedinNotice(
        li.message ||
          "LinkedIn blocked automated fetch. Paste LinkedIn headline/About/Contact text below to extract role, company, skills, and Gmail."
      );
      return;
    }
    if (li.company && !company) setCompany(li.company);
    if (li.job_role && !jobRole) setJobRole(li.job_role);
    if (li.city && !location) setLocation(li.city);
    if (li.bio && !bio) setBio(li.bio);
    if (li.extracted_gmail && !personalEmail) setPersonalEmail(li.extracted_gmail);
    const gmailMsg = li.extracted_gmail ? ` | Gmail: ${li.extracted_gmail}` : "";
    setLinkedinNotice(`LinkedIn data extracted${gmailMsg}`);
  };

  return (
    <div className="card" style={{ maxWidth: "820px", background: "#ffffff", borderTop: "4px solid #e85d04" }}>
      {state?.error && (
        <div
          className="mb-md text-sm"
          style={{
            padding: "0.8rem 1rem",
            borderRadius: "6px",
            background: "#fee2e2",
            border: "1px solid #dc2626",
            color: "#991b1b",
            fontWeight: 600,
          }}
        >
          {state.error}
        </div>
      )}

      <form action={formAction} className="flex flex-col gap-md">
        {/* SRN + Program + Section + Batch Year */}
        <div
          style={{
            padding: "1rem",
            background: "#f8f9fa",
            borderRadius: "8px",
            border: "1px solid #e5e7eb",
          }}
        >
          <div className="text-xs font-bold mb-sm" style={{ color: "#c2410c", textTransform: "uppercase" }}>
            University Identity &amp; Cohort
          </div>
          <div className="grid grid-cols-2 gap-sm">
            <div>
              <label className="font-semibold text-sm mb-xs block">University SRN *</label>
              <input
                type="text"
                name="srn"
                className="input-field"
                placeholder="e.g. R22EH001"
                value={srn}
                onChange={(e) => setSrn(e.target.value.toUpperCase())}
                required
                disabled={pending}
                style={{ textTransform: "uppercase", fontWeight: 600 }}
              />
            </div>
            <div>
              <label className="font-semibold text-sm mb-xs block">Batch Year</label>
              <input
                type="number"
                name="batch_year"
                className="input-field"
                placeholder="2026"
                value={batchYear}
                onChange={(e) => setBatchYear(e.target.value)}
                disabled={pending}
              />
            </div>
            <div>
              <label className="font-semibold text-sm mb-xs block">Program</label>
              <input
                type="text"
                name="program"
                className="input-field"
                placeholder="AIML / AI&DS / CSE"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                disabled={pending}
              />
            </div>
            <div>
              <label className="font-semibold text-sm mb-xs block">Section</label>
              <input
                type="text"
                name="section"
                className="input-field"
                placeholder="A / B / C"
                value={section}
                onChange={(e) => setSection(e.target.value.toUpperCase())}
                disabled={pending}
              />
            </div>
          </div>
        </div>

        {/* Name & Contact */}
        <div className="grid grid-cols-2 gap-sm">
          <div>
            <label className="font-semibold text-sm mb-xs block">First Name *</label>
            <input
              type="text"
              name="first_name"
              className="input-field"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Last Name *</label>
            <input
              type="text"
              name="last_name"
              className="input-field"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Primary Email *</label>
            <input
              type="email"
              name="email"
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">REVA Email</label>
            <input
              type="email"
              name="reva_email"
              className="input-field"
              value={revaEmail}
              onChange={(e) => setRevaEmail(e.target.value)}
              placeholder="srn@reva.edu.in"
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Personal Email</label>
            <input
              type="email"
              name="personal_email"
              className="input-field"
              value={personalEmail}
              onChange={(e) => setPersonalEmail(e.target.value)}
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Contact No</label>
            <input
              type="text"
              name="phone"
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Date of Birth</label>
            <input
              type="date"
              name="dob"
              className="input-field"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Location / City</label>
            <input
              type="text"
              name="location"
              className="input-field"
              placeholder="e.g. Bengaluru"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={pending}
            />
          </div>
        </div>

        {/* Career & Placement */}
        <div className="grid grid-cols-3 gap-sm">
          <div>
            <label className="font-semibold text-sm mb-xs block">Company</label>
            <input
              type="text"
              name="company"
              className="input-field"
              placeholder="e.g. Walmart / Capgemini"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Job Role</label>
            <input
              type="text"
              name="job_role"
              className="input-field"
              placeholder="e.g. Software Engineer"
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              disabled={pending}
            />
          </div>
          <div>
            <label className="font-semibold text-sm mb-xs block">Package (LPA)</label>
            <input
              type="number"
              step="0.01"
              name="package_lpa"
              className="input-field"
              placeholder="e.g. 12.5"
              value={packageLpa}
              onChange={(e) => setPackageLpa(e.target.value)}
              disabled={pending}
            />
          </div>
        </div>

        {/* GitHub URL + Live Preview Button */}
        <div style={{ padding: "1rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
          <label className="font-semibold text-sm mb-xs block">GitHub Profile URL or Username (Auto-Syncs on Save)</label>
          <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
            <input
              type="text"
              name="github_url"
              className="input-field"
              style={{ flex: 1, minWidth: "240px" }}
              placeholder="https://github.com/username or username"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              disabled={pending}
            />
            <button
              type="button"
              onClick={handleFetchGithubPreview}
              disabled={previewingGithub || pending}
              className="btn btn-outline"
            >
              {previewingGithub ? "Fetching..." : "Fetch GitHub Data"}
            </button>
          </div>

          {githubError && (
            <div className="text-xs mt-xs" style={{ color: "#991b1b", fontWeight: 600 }}>
              {githubError}
            </div>
          )}

          {githubPreview && (
            <div className="flex items-center gap-sm mt-sm" style={{ padding: "0.75rem", background: "#ffffff", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
              {githubPreview.github_avatar_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={githubPreview.github_avatar_url}
                  alt={githubPreview.github_username || "GitHub Avatar"}
                  className="avatar-circle"
                  style={{ width: "44px", height: "44px" }}
                />
              )}
              <div className="text-xs" style={{ color: "#334155" }}>
                <strong>@{githubPreview.github_username}</strong> &bull; {githubPreview.github_repos_count ?? 0} Public Repos
                {githubPreview.github_top_languages && githubPreview.github_top_languages.length > 0 && (
                  <div style={{ color: "#c2410c", fontWeight: 600, marginTop: "2px" }}>
                    Languages: {githubPreview.github_top_languages.join(", ")}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: "1rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
          <label className="font-semibold text-sm mb-xs block">LinkedIn Profile URL</label>
          <div className="flex gap-sm mb-xs" style={{ flexWrap: "wrap" }}>
            <input
              type="url"
              name="linkedin_url"
              className="input-field"
              style={{ flex: 1, minWidth: "240px" }}
              placeholder="https://www.linkedin.com/in/username"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              disabled={pending}
            />
            <button
              type="button"
              onClick={handleFetchLinkedinPreview}
              disabled={fetchingLinkedin || pending}
              className="btn btn-outline"
            >
              {fetchingLinkedin ? "Fetching..." : "Fetch LinkedIn Data"}
            </button>
          </div>
          <textarea
            rows={2}
            className="input-field"
            placeholder="Optional: Paste LinkedIn headline/About/Contact text to auto-extract role, company, and @gmail.com"
            value={linkedinFallback}
            onChange={(e) => setLinkedinFallback(e.target.value)}
            disabled={pending}
          />
          {linkedinError && (
            <div className="text-xs mt-xs" style={{ color: "#991b1b", fontWeight: 600 }}>
              {linkedinError}
            </div>
          )}
          {linkedinNotice && (
            <div className="text-xs mt-xs" style={{ color: "#c2410c", fontWeight: 600 }}>
              {linkedinNotice}
            </div>
          )}
        </div>

        <div>
          <label className="font-semibold text-sm mb-xs block">Bio</label>
          <textarea
            name="bio"
            className="input-field"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            disabled={pending}
          />
        </div>

        <div className="flex gap-sm mt-sm">
          <button type="submit" className="btn btn-accent" disabled={pending}>
            {pending ? "Saving..." : submitLabel}
          </button>
          <button type="button" className="btn btn-outline" onClick={() => router.back()} disabled={pending}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
